// The hero planet is the message itself: 16,384 points, one for every byte of
// the sealed body the terminal has just made. A byte sets the height and the
// brightness of its point, so a new seal is 16 KB sent to the graphics card and
// a wave that carries it around the sphere. While Kate's key is held the noise
// drains away and only the bytes of the text stay lit, at the pole: all the
// rest was padding.
import { BLOB_BYTES } from './seal';
import { clamp, webgl } from './util';

const WAVE_MS = 850;
const KEY_MS = 900;

const VERT = `#version 300 es
in vec3 aPos;
in float aOld, aNew;                       // the byte before and after this seal, 0..1
uniform vec2 uView, uTurn;                 // css px; spin and tilt
uniform vec3 uBall;                        // centre and radius in css px
uniform float uDpr, uWave, uKey, uLit, uDim;
out vec4 vCol;
const vec3 ICE = vec3(.56, .85, 1.), AMBER = vec3(1., .85, .54);
void main() {
  float c = cos(uTurn.x), s = sin(uTurn.x);
  vec3 p = vec3(aPos.x * c + aPos.z * s, aPos.y, aPos.z * c - aPos.x * s);
  c = cos(uTurn.y); s = sin(uTurn.y);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);

  // the new bytes arrive from the side that faces the terminal
  float way = acos(clamp(dot(p, normalize(vec3(-.75, .3, -.6))), -1., 1.)) / 3.14159;
  float k = smoothstep(0., .13, uWave * 1.13 - way);
  float byte = mix(aOld, aNew, k), front = 4. * k * (1. - k);
  // the key works from the pole, where the text begins
  float o = smoothstep(0., .22, uKey * 1.22 - acos(clamp(-aPos.y, -1., 1.)) / 3.14159);
  float lit = step(float(gl_VertexID), uLit - .5);
  float edge = 4. * o * (1. - o);

  float rise = mix((byte - .5) * .1, lit * .03, o) + front * .05 + edge * .03;
  float glow = mix(.26 + .74 * byte * byte, mix(.36, 1., lit), o) + front * .5 + edge * .35;
  float size = mix(1.4 + 1.7 * byte, mix(1.5, 4.4, lit), o) + front * .6;
  vec3 col = mix(mix(ICE, vec3(1.), front * .7), mix(ICE, AMBER, max(lit, edge)), o);

  vec3 q = p * (1. + rise);
  float persp = 2.6 / (2.6 + q.z);
  vec2 px = uBall.xy + q.xy * uBall.z * persp;
  gl_Position = vec4(px.x / uView.x * 2. - 1., 1. - px.y / uView.y * 2., 0., 1.);
  gl_PointSize = max(size * persp * uDpr * clamp(uBall.z / 330., .7, 1.), 1.);
  float depth = clamp(.5 - .5 * q.z, 0., 1.);
  vCol = vec4(col, min(glow, 1.4) * pow(depth, 1.5) * uDim);
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec4 vCol;
out vec4 oCol;
void main() {
  float a = smoothstep(.5, .15, length(gl_PointCoord - .5)) * vCol.a;
  oCol = vec4(vCol.rgb * a, a);
}`;

interface Ball { x: number; y: number; r: number; spin: number; tilt: number; dim: number }

/** Null where there is no graphics card to draw it: the caller then draws its own
 *  globe. `redraw` is called when the picture was lost and can be drawn again. */
export function makePlanet(below: HTMLCanvasElement, still: boolean, redraw: () => void) {
  const canvas = document.createElement('canvas');
  const gl = webgl(canvas, { antialias: false })!;
  if (!gl) return null;
  below.after(canvas);

  const bytes = new Uint8Array(BLOB_BYTES);
  const places = new Float32Array(BLOB_BYTES * 3);
  for (let i = 0; i < BLOB_BYTES; i++) {
    // a sunflower spiral from the pole that faces the visitor: byte 0 first
    const y = 2 * (i + 0.5) / BLOB_BYTES - 1, r = Math.sqrt(1 - y * y), phi = i * 2.39996323;
    places.set([Math.cos(phi) * r, y, Math.sin(phi) * r], i * 3);
  }

  let older: WebGLBuffer, newer: WebGLBuffer, at: Record<string, WebGLUniformLocation>;
  function setup() {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const attribute = (name: string, data: Float32Array | Uint8Array, size: number, type: number) => {
      const buffer = gl.createBuffer()!, place = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, type, type === gl.UNSIGNED_BYTE, 0, 0);
      return buffer;
    };
    attribute('aPos', places, 3, gl.FLOAT);
    older = attribute('aOld', bytes, 1, gl.UNSIGNED_BYTE);
    newer = attribute('aNew', bytes, 1, gl.UNSIGNED_BYTE);
    at = Object.fromEntries(['uView', 'uTurn', 'uBall', 'uDpr', 'uWave', 'uKey', 'uLit', 'uDim']
      .map((name) => [name, gl.getUniformLocation(program, name)!]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  }
  setup();
  // phones take the graphics memory of a page that sleeps
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); redraw(); });

  let waveAt = 0, held = false, lit = 0, key = 0;
  return {
    /** 0 = sealed, 1 = open. */
    get key() { return key; },
    show(next: Uint8Array) {
      gl.bindBuffer(gl.ARRAY_BUFFER, older);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bytes);
      bytes.set(next);
      gl.bindBuffer(gl.ARRAY_BUFFER, newer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, bytes);
      waveAt = performance.now();
    },
    hold(on: boolean, textBytes: number) {
      held = on;
      lit = textBytes;
    },
    /** Moves the key on by `dt` ms; before `key` is read for this frame. */
    turnKey(dt: number) {
      const step = still ? 1 : dt / KEY_MS;
      key = clamp(key + (held ? step : -step), 0, 1);
    },
    draw(ball: Ball) {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at.uView, w, h);
      gl.uniform2f(at.uTurn, ball.spin, ball.tilt);
      gl.uniform3f(at.uBall, ball.x, ball.y, ball.r);
      gl.uniform1f(at.uDpr, dpr);
      gl.uniform1f(at.uWave, still ? 1 : clamp((performance.now() - waveAt) / WAVE_MS, 0, 1));
      gl.uniform1f(at.uKey, key);
      gl.uniform1f(at.uLit, lit);
      gl.uniform1f(at.uDim, ball.dim);
      gl.drawArrays(gl.POINTS, 0, BLOB_BYTES);
    },
  };
}
