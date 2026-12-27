// The relay node's canvas renderers — one visual family in one module: the
// dot-shell (the hero globe's language zoomed to ONE node of the network),
// the contained singularity glimpsed through it, the event horizon of the
// opened core, and the IN/OUT ports on the shell equator.
// Scroll owns every gate (the open/alpha inputs are pure functions of p,
// both directions); only the instability/spin textures are ambient time,
// the same class as the stars. `q` scales glow cost down for mobile —
// shadowBlur is the canvas hot path; dot density is never reduced.
import { bend, clamp, makeSpecks, type Pt } from './util';

/** A ring of light with warm bloom — the shared idiom of both hot edges here,
 *  the horizon and the small singularity. The side that comes towards us
 *  (`hotAt`) burns brighter and whiter, and fades into the rest without a seam. */
function glowRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, base: number, hot: number, hotAt: number, wide: number, width: number, blur: number) {
  // conic gradients came late to Safari (16.1): an older one gets an even ring
  const light = ctx.createConicGradient?.(hotAt, x, y);
  if (light) for (let i = 0; i <= 16; i++) {
    const away = Math.min(i, 16 - i) / 8 * Math.PI, k = Math.exp(-((away / wide) ** 2));
    light.addColorStop(i / 16, `rgba(255,${Math.round(207 + 34 * k)},${Math.round(156 + 63 * k)},${clamp(base + (hot - base) * k, 0, 1)})`);
  }
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832);
  ctx.strokeStyle = light ?? `rgba(255,214,166,${base})`;
  ctx.lineWidth = width;
  ctx.shadowColor = 'rgba(255,185,115,.95)'; ctx.shadowBlur = blur;
  ctx.stroke(); ctx.shadowBlur = 0;
}

/** Strands of light that run around the edge, each at its own speed. */
function strands(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, reach: number, alpha: number, hotAt: number, t: number) {
  for (let i = 0; i < n; i++) {
    const h = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    const long = 0.5 + 1.5 * h(1), from = 6.2832 * h(2) + t * (0.22 + 0.5 * h(3));
    const side = 0.55 + 0.45 * Math.cos(from + long / 2 - hotAt), out = r + reach * h(4) ** 2;
    ctx.lineWidth = 0.5 + 0.6 * h(5);
    // two strokes, one short in one long: the ends taper
    for (const [cut, part] of [[0, 0.45], [0.22, 0.55]] as const) {
      ctx.beginPath(); ctx.arc(x, y, out, from + long * cut, from + long * (1 - cut));
      ctx.strokeStyle = `rgba(255,${Math.round(196 + 44 * h(6))},${Math.round(132 + 70 * h(6))},${alpha * side * part})`;
      ctx.stroke();
    }
  }
}

// Opening = an iris: dots inside the aperture slide out to its rim and bunch
// there, reading as the cut edge of the parted shell around the exposed core.
export function makeShell(N = 500) {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), phi = i * 2.39996323;
    pts.push([Math.cos(phi) * r, y, Math.sin(phi) * r]);
  }
  const F = 2.6, tilt = 0.35, tc = Math.cos(tilt), tsn = Math.sin(tilt), specks = makeSpecks();
  // `hole` is the radius of the black hole inside, which bends the light of the
  // dots behind it around its edge; `wave` (0..1) runs over the shell from the
  // front to the back when the hole has swallowed something.
  return (ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, open: number, alpha: number, t: number, hole = 0, wave = 0) => {
    if (alpha <= 0.02 || R <= 2) return;
    const ang = t * 0.1, ca = Math.cos(ang), sa = Math.sin(ang);
    const g = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.55);
    g.addColorStop(0, `rgba(60,120,160,${0.10 * alpha})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);
    // aperture slightly WIDER than the core's clip circle (journey keeps the
    // DOM core at coreR = R/1.16), so rim dots always sit outside the face
    const apR = open * R * 0.92;
    for (const [x0, y0, z0] of pts) {
      const xr = x0 * ca + z0 * sa, zr = -x0 * sa + z0 * ca;
      const yr = y0 * tc - zr * tsn, zt = y0 * tsn + zr * tc;
      const s = F / (F + zt);
      let px = xr * R * s, py = yr * R * s;
      let a = Math.max(0, 0.95 - (zt + 1) * 0.5) * alpha;
      const front = zt < 0;
      if (wave > 0 && wave < 1) {
        const at = Math.acos(clamp(-zt, -1, 1)), k = Math.exp(-(((at - wave * 3.4) / 0.34) ** 2)) * (1 - wave);
        px *= 1 + 0.13 * k; py *= 1 + 0.13 * k; a = Math.min(1, a + 0.7 * k * alpha);
      }
      if (front) {
        const rho = Math.hypot(px, py);
        if (rho < apR) {
          // inside the iris: slide along the view ray to just past the rim —
          // deeper dots travel further and fade harder (the shell "dilates")
          const k = rho / Math.max(apR, 1);
          const f = (apR + 2 + (1 - k) * 5) / Math.max(rho, 0.5);
          px *= f; py *= f;
          a *= 0.35 + 0.65 * k;
        }
      } else {
        a *= 1 - open * 0.45;   // opened shell reads hollow from behind
        // the deeper behind the hole, the further its light has to come around
        const b = Math.hypot(px, py), f = bend(b, hole * Math.sqrt(zt));
        if (f > 1.25) {
          // near the middle a dot is drawn out along the edge into an arc
          const at = Math.atan2(py, px), half = Math.min(0.8, 1.1 / Math.max(b, 1));
          specks.arc(cx, cy, b * f, at - half, at + half, Math.min(0.8, (a + 0.07 * alpha) * Math.min(f, 5)));
          continue;
        }
        px *= f; py *= f;
      }
      if (a > 0.02) specks.dot(cx + px, cy + py, front ? 1.5 : 0.9, a);
    }
    specks.paint(ctx, '143,216,255');
  };
}

// The CONTAINED singularity: glimpsed through the closed shell — a small
// black hole that looks barely stable. Brightness is scroll-gated (a, from
// presence × sealed-ness); the instability texture — flicker, wander,
// flares, orbiting debris — is ambient time. Drawn UNDER the shell dots,
// so the lattice passes in front: caged.
export function drawSingularity(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, a: number, t: number, q = 1) {
  if (a <= 0.02 || r <= 2) return;
  // irregular flicker (two beating sines) + slow breath + rare flare spikes
  const fl = 0.55 + 0.30 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.7) + 0.15 * Math.sin(t * 1.2);
  const flare = Math.pow(Math.max(0, Math.sin(t * 0.83 + 0.6)), 24);
  const jx = cx + 1.6 * Math.sin(t * 9.7), jy = cy + 1.6 * Math.cos(t * 8.3 + 2);
  const rw = r * (1 + 0.035 * Math.sin(t * 5.9) + 0.10 * flare);
  const glow = ctx.createRadialGradient(jx, jy, rw * 0.55, jx, jy, rw * (1.9 + 1.1 * flare));
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.3, `rgba(255,160,80,${(0.16 + 0.30 * flare) * fl * a})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(jx - rw * 3.2, jy - rw * 3.2, rw * 6.4, rw * 6.4);
  // the hole itself — swallows even the shell's own light
  ctx.beginPath(); ctx.arc(jx, jy, rw, 0, 6.28);
  ctx.fillStyle = `rgba(0,0,0,${0.92 * a})`; ctx.fill();
  // flickering horizon ring, its bright side wandering around
  const hotAt = t * 0.9 + 0.75;
  strands(ctx, jx, jy, rw, 14, rw * 0.07, 0.5 * fl * a, hotAt, t * 2.2);
  glowRing(ctx, jx, jy, rw, (0.5 + 0.35 * flare) * fl * a, (1.05 + 0.5 * flare) * fl * a, hotAt, 0.8 + 0.25 * Math.sin(t * 2.3), 1.9 + 1.5 * flare, (15 + 28 * flare) * q);
  // debris sparks on tight decaying orbits
  for (let i = 0; i < 3; i++) {
    const sp = 1.6 + i * 0.53, ph = i * 2.1;
    const orr = rw * (1.25 + 0.18 * Math.sin(t * 0.7 + ph) + 0.12 * i);
    const ang = t * sp + ph;
    ctx.beginPath(); ctx.arc(jx + Math.cos(ang) * orr, jy + Math.sin(ang) * orr * 0.92, 1.3, 0, 6.28);
    ctx.fillStyle = `rgba(255,220,170,${0.8 * fl * a})`;
    ctx.shadowColor = 'rgba(255,185,115,.9)'; ctx.shadowBlur = 8 * q; ctx.fill(); ctx.shadowBlur = 0;
  }
}

// EVENT HORIZON of the opened core: the face swallows all light, so
// everything visible lives at the edge — a warm photon ring hugging the
// clip circle, doppler-bright on the approaching side, plus a soft
// accretion halo bleeding outward. p-keyed like the iris; only the strands
// of light around it move by themselves. `fed` (0..1): it is swallowing.
export function drawHorizon(ctx: CanvasRenderingContext2D, cx: number, cy: number, rr: number, a: number, t: number, q = 1, fed = 0) {
  if (a <= 0.02 || rr <= 2) return;
  const halo = ctx.createRadialGradient(cx, cy, rr * 0.78, cx, cy, rr * 1.62);
  halo.addColorStop(0, 'rgba(0,0,0,0)');
  halo.addColorStop(0.28, `rgba(255,178,102,${(0.20 + 0.22 * fed) * a})`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - rr * 1.7, cy - rr * 1.7, rr * 3.4, rr * 3.4);
  // black up to the ring itself: the DOM face ends a little short of it
  ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fill();
  const hotAt = 3.28;   // the left side spins towards the viewer
  strands(ctx, cx, cy, rr + 1, 34, rr * (0.045 + 0.05 * fed), (0.55 + 0.3 * fed) * a, hotAt, t);
  glowRing(ctx, cx, cy, rr, 0.6 * a, 1.05 * a, hotAt, 1.05, 2.8 + 1.4 * fed, (26 + 22 * fed) * q);
}

// IN/OUT ports on the LIVE shell — ice slits + tags (the cold network
// family, not the warm accretion one); they flare while the traveler is
// scanned through. `ang` is the port's polar angle below the horizontal
// (0 = equator side): the slit lies along the shell TANGENT at the port,
// and the label sits just outside along the radial.
export function drawPorts(ctx: CanvasRenderingContext2D, intake: Pt, outlet: Pt, a: number, scanIn: number, scanOut: number, q = 1, ang = 0) {
  if (a <= 0.02) return;
  ctx.font = '7px IBM Plex Mono'; ctx.textAlign = 'center';
  const s = Math.sin(ang), c = Math.cos(ang);
  // unit tangents at (∓cos ang, +sin ang)·R from center (screen y down)
  const tang: Record<string, Pt> = { in: { x: s, y: c }, out: { x: -s, y: c } };
  // outward radials — label offset direction
  const rad: Record<string, Pt> = { in: { x: -c, y: s }, out: { x: c, y: s } };
  for (const [pt, lbl, scan] of [[intake, 'in', scanIn], [outlet, 'out', scanOut]] as [Pt, string, number][]) {
    const h = 8 + scan * 3, tg = tang[lbl], rd = rad[lbl];
    ctx.beginPath();
    ctx.moveTo(pt.x - tg.x * h, pt.y - tg.y * h);
    ctx.lineTo(pt.x + tg.x * h, pt.y + tg.y * h);
    ctx.strokeStyle = `rgba(143,216,255,${(0.5 + 0.5 * scan) * a})`;
    ctx.lineWidth = 2 + scan * 1.5;
    ctx.shadowColor = 'rgba(143,216,255,.9)'; ctx.shadowBlur = scan * 14 * q;
    ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(120,160,190,${0.8 * a})`;
    ctx.fillText(lbl, pt.x + rd.x * 20, pt.y + rd.y * 20 + 3);
  }
  ctx.textAlign = 'left';
}
