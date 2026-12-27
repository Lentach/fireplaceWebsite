// The last relay, seen as it would really look. For every pixel the graphics
// card follows one ray of light backwards, from the eye past a black hole that
// does not rotate (Schwarzschild), and adds what the ray meets: the glowing disk,
// sometimes twice, because light goes around the back, or the stars behind.
// Lengths are in Schwarzschild radii, so the horizon is at 1, the photon ring at
// 1.5 and the disk begins at 3, the last orbit that holds.
import { clamp, ease, lerp, mouse, rafOnScreen, webgl } from './util';

const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes, uHole;          // canvas and centre of the hole, px from the top left
uniform float uUnit, uTime, uPitch; // px per radius; seconds; height of the eye over the disk
out vec4 oCol;

const float EYE = 26., FAR = 15., IN = 3., OUT = 11., PERIOD = 14.;

float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

float noise(vec2 p, float around) {   // wraps around the disk
  vec2 i = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  float a = mod(i.y, around), b = mod(i.y + 1., around);
  return mix(mix(hash(vec3(i.x, a, around)), hash(vec3(i.x + 1., a, around)), f.x),
             mix(hash(vec3(i.x, b, around)), hash(vec3(i.x + 1., b, around)), f.x), f.y);
}
float gas(float r, float turns) {
  return .5 * noise(vec2(r * 4., turns * 14.), 14.) + .3 * noise(vec2(r * 10., turns * 30.), 30.)
       + .2 * noise(vec2(r * 24., turns * 64.), 64.);
}

// light and opacity where the ray, travelling along v, cuts the disk at c
vec4 disk(vec3 c, float r, vec3 v) {
  // inner orbits are faster, so one pattern would wind up for ever: two take turns
  float turns = atan(c.z, c.x) / 6.28318, speed = .9 * pow(r, -1.5), k = fract(uTime / PERIOD), l = fract(k + .5);
  float n = mix(gas(r, turns + k * PERIOD * speed), gas(r + 9., turns + l * PERIOD * speed), abs(2. * k - 1.));
  // the side that comes towards the eye is brighter and whiter
  float beta = sqrt(.5 / (r - 1.));
  float shift = sqrt(1. - 1.5 / r) / (1. - beta * dot(normalize(vec3(c.z, 0., -c.x)), -v));
  float heat = pow(IN / r, 1.1) * shift;
  vec3 col = mix(vec3(.62, .17, .04), vec3(1., .62, .27), smoothstep(.12, .62, heat));
  col = mix(col, vec3(1., .93, .83), smoothstep(.6, 1.35, heat));
  float bright = pow(IN / r, 1.7) * pow(shift, 3.) * (.2 + 2.1 * n * n);
  return vec4(col * bright * 2.6, smoothstep(IN, IN + .35, r) * smoothstep(OUT, 6., r) * (.3 + .7 * n));
}

vec3 stars(vec3 d) {
  vec3 sum = vec3(0.);
  for (float k = 0.; k < 2.; k++) {
    vec3 q = d * (22. + 23. * k), id = floor(q);
    float h = hash(id + 11. * k);
    if (h < .86) continue;
    vec3 at = normalize(id + .5 + .6 * (vec3(hash(id + 1.7), hash(id + 3.1), hash(id + 5.3)) - .5));
    float s = smoothstep(.0024 - .0008 * k, 0., length(at - d));
    sum += mix(vec3(.72, .88, 1.), vec3(1., .88, .72), step(.965, h)) * s * (.3 + 5. * (h - .86));
  }
  return sum;
}

void main() {
  vec2 at = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uHole) / uUnit;
  float cp = cos(uPitch), sp = sin(uPitch);
  vec3 p = EYE * vec3(0., sp, cp);
  vec3 v = normalize(vec3(at.x, 0., 0.) - at.y * vec3(0., cp, -sp) - p);
  vec3 light = vec3(0.);
  float clear = 1.;
  bool fell = false;

  // space is as good as flat outside FAR: start where the ray enters it
  float b = dot(p, v), inside = b * b - dot(p, p) + FAR * FAR;
  if (inside > 0.) {
    p -= v * (b + sqrt(inside));
    vec3 h = cross(p, v);
    float pull = -1.5 * dot(h, h);
    for (int i = 0; i < 160; i++) {
      float r2 = dot(p, p);
      if (r2 < 1.) { fell = true; break; }
      if (r2 > FAR * FAR + 1. || clear < .02) break;
      float r = sqrt(r2), dt = clamp(.14 * r - .06, .05, .9);
      vec3 half_ = v + .5 * dt * pull * p / (r2 * r2 * r), q = p + dt * half_;
      float s2 = dot(q, q);
      v = half_ + .5 * dt * pull * q / (s2 * s2 * sqrt(s2));
      if (p.y * q.y < 0.) {
        vec3 c = mix(p, q, p.y / (p.y - q.y));
        float rc = length(c.xz);
        if (rc > IN && rc < OUT) {
          vec4 d = disk(c, rc, normalize(v));
          light += clear * d.a * d.rgb;
          clear *= 1. - d.a * .85;
        }
      }
      p = q;
    }
  }
  if (!fell) {
    v = normalize(v);
    float turn = uTime * .014, ct = cos(turn), st = sin(turn);
    light += clear * stars(vec3(v.x * ct + v.z * st, v.y, v.z * ct - v.x * st));
    light += vec3(1., .55, .22) * .085 * exp(-.5 * max(length(at) - 2.6, 0.));   // what the air of a lens adds
  }
  // the section has no visible edge: the picture fades into the page
  float y = gl_FragCoord.y / uRes.y;
  light = (1. - exp(-1.3 * light)) * smoothstep(0., .07, y) * smoothstep(1., .93, y);
  oCol = vec4(light + (hash(vec3(gl_FragCoord.xy, 1.)) - .5) / 255., 1.);
}`;

/** Fills `canvas`, with the hole centred in the free space above `text`. It
 *  moves where the graphics card can follow and is a still picture elsewhere. */
export function initBlackHole(canvas: HTMLCanvasElement, text: HTMLElement) {
  const gl = webgl(canvas, { alpha: false, antialias: false })!;
  if (!gl) return;
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the driver may take a second over this program; where it can say when it
  // is done, the page does not wait for it
  let patient: KHR_parallel_shader_compile | null;
  let program: WebGLProgram, at: Record<string, WebGLUniformLocation> | null;
  function setup() {
    patient = gl.getExtension('KHR_parallel_shader_compile');   // here, because a restored context has none
    program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    at = null;
  }
  setup();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); if (still) once(); });

  let scale = Math.min(devicePixelRatio || 1, 1.5), late = 0, last = 0;
  // under 25 pictures a second it gets fewer and fewer pixels, and at last stands still
  function pace() {
    const now = performance.now(), took = Math.min(now - last, 200);   // more: the page was away
    last = now;
    late = took > 40 ? late + took : Math.max(0, late - took);
    if (late < 400) return;
    late = 0;
    if (scale > 0.5) scale *= 0.6;
    else { still = true; scale = 0.75; once(); }
  }
  /** False while the driver still compiles. */
  function paint() {
    if (!at) {
      if (patient && !gl.getProgramParameter(program, patient.COMPLETION_STATUS_KHR)) return false;
      gl.useProgram(program);
      at = Object.fromEntries(['uRes', 'uHole', 'uUnit', 'uTime', 'uPitch']
        .map((name) => [name, gl.getUniformLocation(program, name)!]));
    }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const free = text.offsetTop, box = canvas.getBoundingClientRect();
    // on the way in the eye comes down from above until the disk is almost a line
    const near = still ? 1 : ease(clamp((innerHeight - box.top) / (innerHeight * 0.95), 0, 1));
    gl.uniform2f(at.uRes, canvas.width, canvas.height);
    gl.uniform2f(at.uHole, canvas.width / 2, free * 0.57 * scale);
    gl.uniform1f(at.uUnit, Math.min(Math.max(w / 23, 27), free / 11) * scale);
    gl.uniform1f(at.uTime, still ? 40 : 40 + performance.now() / 1000);
    gl.uniform1f(at.uPitch, lerp(0.75, 0.15, near) + (still ? 0 : (mouse.y - 0.5) * 0.09));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
  const once = () => { if (!paint()) setTimeout(once, 100); };
  if (still) once();
  else rafOnScreen(canvas, () => { if (!still && paint()) pace(); });
  window.addEventListener('resize', () => { if (still) once(); });
}
