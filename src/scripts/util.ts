// Shared math + canvas helpers for the landing page.
export interface Pt { x: number; y: number }

export const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1);
export const ease = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (s: string) => s[(Math.random() * s.length) | 0];
export const fake = (n: number) => Array.from({ length: n }, () => rnd(B64)).join('');
/** The first `n` characters of a sealed body as our server gets it: a version
 *  byte 0x01, which base64url writes as "A" and one of sixteen letters, then
 *  noise. No prefix tells what is inside. */
export const envelope = (n: number) => `A${rnd('QRSTUVWXYZabcdef')}${fake(n - 2)}`;
/** Light that passes a black hole is bent, so a thing behind it is seen around
 *  its edge: how many times further out than its true place, `b` px from the
 *  middle. `e` is the hole's reach: its radius for things far behind, 0 for
 *  things no further away than the hole. */
export const bend = (b: number, e: number) => (1 + Math.sqrt(1 + 4 * (e / Math.max(b, 0.5)) ** 2)) / 2;
/** WebGL2, or null: also where only the processor could draw it, too slowly. */
export const webgl = (canvas: HTMLCanvasElement, options?: WebGLContextAttributes) =>
  canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, ...options });
export const bez = (p1: Pt, cp: Pt, p2: Pt, t: number): Pt => {
  const q = 1 - t;
  return {
    x: q * q * p1.x + 2 * q * t * cp.x + t * t * p2.x,
    y: q * q * p1.y + 2 * q * t * cp.y + t * t * p2.y,
  };
};

/** Global pointer position in 0..1 viewport space (parallax input). */
export const mouse = { x: 0.5, y: 0.5 };
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX / innerWidth;
    mouse.y = e.clientY / innerHeight;
  });
}

/** Size a canvas to its CSS box (dpr-capped) and return a scaled 2D context. */
export function fit(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return ctx;
}

export interface Star { x: number; y: number; r: number; tw: number; sp: number }
export const makeStars = (W: number, H: number, n: number): Star[] =>
  Array.from({ length: n }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: Math.random() * 1.1 + 0.2, tw: Math.random() * 6.28, sp: 0.3 + Math.random() * 1.2,
  }));

/** The sky behind a black hole at (x, y): `e` is the hole's reach (see bend),
 *  `turn` how far the sky has turned around it, `streak` how far each star is
 *  drawn out while it turns. */
export interface Sky { x: number; y: number; e: number; turn: number; streak: number }

/** Hundreds of small arcs and dots in a handful of strokes: those of about the
 *  same brightness share one. Painting them one by one is what a slow phone
 *  spends its time on. */
export function makeSpecks() {
  const LEVELS = 10, dots: number[][] = [], arcs: number[][] = [];
  for (let i = 0; i < LEVELS; i++) { dots.push([]); arcs.push([]); }
  const shelf = (a: number) => clamp(Math.floor(a * LEVELS), 0, LEVELS - 1);
  return {
    dot(x: number, y: number, r: number, a: number) { dots[shelf(a)].push(x, y, r); },
    arc(x: number, y: number, r: number, from: number, to: number, a: number) { arcs[shelf(a)].push(x, y, r, from, to); },
    paint(ctx: CanvasRenderingContext2D, rgb: string, width = 1.2) {
      const full = ctx.globalAlpha;
      ctx.fillStyle = ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = width;
      for (let i = 0; i < LEVELS; i++) {
        const d = dots[i], a = arcs[i];
        ctx.globalAlpha = full * (i + 0.5) / LEVELS;
        if (a.length) {
          ctx.beginPath();
          for (let k = 0; k < a.length; k += 5) { ctx.moveTo(a[k] + a[k + 2] * Math.cos(a[k + 3]), a[k + 1] + a[k + 2] * Math.sin(a[k + 3])); ctx.arc(a[k], a[k + 1], a[k + 2], a[k + 3], a[k + 4]); }
          ctx.stroke(); a.length = 0;
        }
        if (d.length) {
          ctx.beginPath();
          for (let k = 0; k < d.length; k += 3) { ctx.moveTo(d[k] + d[k + 2], d[k + 1]); ctx.arc(d[k], d[k + 1], d[k + 2], 0, 6.2832); }
          ctx.fill(); d.length = 0;
        }
      }
      ctx.globalAlpha = full;
    },
  };
}

const starSpecks = makeSpecks();
export function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], t: number, tint: string, par: number, sky?: Sky) {
  const dx = (mouse.x - 0.5) * par, dy = (mouse.y - 0.5) * par, W = ctx.canvas.clientWidth, H = ctx.canvas.clientHeight;
  for (const st of stars) {
    let x = st.x + dx * st.r, y = st.y + dy * st.r;
    const a = 0.22 + 0.45 * Math.abs(Math.sin(st.tw + t * st.sp));
    if (sky) {
      const b = Math.hypot(x - sky.x, y - sky.y), r = b * bend(b, sky.e), at = Math.atan2(y - sky.y, x - sky.x) + sky.turn;
      x = sky.x + Math.cos(at) * r; y = sky.y + Math.sin(at) * r;
      if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
      if (sky.streak > 0.004) starSpecks.arc(sky.x, sky.y, r, at - sky.streak, at, a * 0.5);
    }
    starSpecks.dot(x, y, st.r, a);
  }
  starSpecks.paint(ctx, tint, 1);
}

/** Stars far beyond the edges of the screen, as many per area as makeStars, so
 *  that a sky that turns around (x, y) never shows an empty corner. */
export function makeSky(W: number, H: number, x: number, y: number, n: number): Star[] {
  const reach = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 12;
  return makeStars(2 * reach, 2 * reach, Math.round(n * 4 * reach * reach / (W * H)))
    .map((s) => ({ ...s, x: s.x + x - reach, y: s.y + y - reach }));
}

export function ring(ctx: CanvasRenderingContext2D, pos: Pt, t01: number, maxR: number, rgb: string) {
  if (t01 <= 0 || t01 >= 1) return;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 6 + maxR * ease(t01), 0, 6.28);
  ctx.strokeStyle = `rgba(${rgb},${0.7 * (1 - t01)})`;
  ctx.lineWidth = 1.5 * (1 - t01) + 0.5;
  ctx.stroke();
}

/** Text only when it is new: writing the same again would still cost a layout. */
export const write = (el: Element, text: string) => { if (el.textContent !== text) el.textContent = text; };

export const rectC = (el: Element): Pt => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Chat-style auto-grow: an empty textarea stays at its native one-row
 *  height; entered content expands to fit its wrapped lines (CSS max-height
 *  caps it). Ignoring empty scrollHeight matters because browsers measure a
 *  wrapped placeholder as content — Kate's narrower mic-equipped composer
 *  otherwise becomes two rows before anything is typed. */
export function autoGrow(el: HTMLTextAreaElement) {
  el.style.height = 'auto';
  if (el.value === '') return;
  el.style.height = `${el.scrollHeight}px`;
}

/** Drives `frame` on requestAnimationFrame ONLY while `target` intersects the
 *  viewport (grown by `margin`): the loop pauses once it scrolls off — saving
 *  CPU/battery across the long page — and resumes with an immediate frame on
 *  re-entry. Reduced-motion "paint once, don't loop" is the caller's call. */
export function rafOnScreen(target: Element, frame: () => void, margin = '200px') {
  let id = 0;
  const tick = () => { frame(); id = requestAnimationFrame(tick); };
  new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { if (!id) tick(); }
    else if (id) { cancelAnimationFrame(id); id = 0; }
  }, { rootMargin: margin }).observe(target);
}
