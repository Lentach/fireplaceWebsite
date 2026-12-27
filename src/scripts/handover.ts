// Section 05, between the relay and the phone the message is for. The envelope
// that came in is the one that goes out (the letter check). It waits until the
// phone wakes up. Once the phone has it, our own copy is drawn into the hole.
//
// Everything is a function of `wait`, `fly` and `fall`, which run from 0 to 1 the
// way the message goes: scrolling back plays it backwards, and a reply plays it
// mirrored, on Bob's side. Only the run of the letters is ambient time, like the
// rows inside the relay.
import { B64, bend, clamp, ease, fit, lerp, ring, seg, write, type Pt } from './util';

/* the beats of `wait` */
const CHECK = [0.13, 0.37] as const, KNOCK = [0.40, 0.51] as const, CLOCK = [0.55, 0.87] as const, WAKE = [0.89, 1] as const;
/* the beats of `fall` */
const GOT_IT = [0, 0.15] as const, DRAIN = [0.16, 0.86] as const;

// Bob writes on Tuesday and Kate looks at her phone on Friday; she answers at
// once, and he reads it at noon. Minutes since Sunday, midnight.
const at = (day: number, h: number, m: number) => (day * 24 + h) * 60 + m;
const TIMES = { 1: [at(2, 8, 12), at(5, 7, 30)], [-1]: [at(5, 7, 31), at(5, 12, 4)] } as const;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const two = (n: number) => String(n).padStart(2, '0');
const span = (m: number) => m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} d ${Math.floor(m % 1440 / 60)} h`;

const TURNS = 3;      // the copy goes three times around the hole
const STEPS = 540;
const INKS = 20;      // colours along that way: ice, white, amber, and red at the edge

/* Every letter in every ink, stamped from here: a canvas that has to draw 250
   turned letters anew each frame is too slow for a phone. */
const CELL_W = 24, CELL_H = 36;   // three times the size they are seen in
function makeStamps() {
  const sheet = document.createElement('canvas'); sheet.width = B64.length * CELL_W; sheet.height = (INKS + 1) * CELL_H;
  const c = sheet.getContext('2d')!;
  c.font = "500 36px 'IBM Plex Mono'"; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i <= INKS; i++) {
    const u = i / INKS, k = (a: number, b: number) => clamp((u - a) / (b - a), 0, 1);
    const mix = (ice: number, white: number, amber: number, red: number) =>
      Math.round(lerp(lerp(lerp(ice, white, k(0.02, 0.2)), amber, k(0.3, 0.68)), red, k(0.76, 0.98)));
    c.fillStyle = `rgba(${mix(160, 240, 255, 214)},${mix(218, 246, 206, 84)},${mix(255, 252, 130, 40)},${(1 - k(0.8, 1) ** 2).toFixed(3)})`;
    for (let n = 0; n < B64.length; n++) c.fillText(B64[n], (n + 0.5) * CELL_W, (i + 0.5) * CELL_H);
  }
  return sheet;
}

export interface Scene {
  dir: 1 | -1; wait: number; fly: number; fall: number;
  gate: Pt;                    // where the envelope waits
  store: Pt;                   // where our copy stands
  hole: Pt; edge: number;      // the opened hole and its radius
  under: number;               // y of the free line below the relay
  phone: { x: number; y: number; w: number; h: number };   // the phone the message is for, as seen
  capsule: number;             // width of an envelope before it is scaled
  mobile: boolean; W: number; H: number; t: number;
}

/** How far the letter check has come: the letters before it are the same. */
export const checked = (wait: number, letters: number) => seg(wait, CHECK[0], CHECK[1]) * (letters + 6);
/** How far the clock of the wait has run, 0..1. */
export const waited = (wait: number) => seg(wait, CLOCK[0], CLOCK[1]);
/** The size of both envelopes at the relay: they come closer for the check. */
export const atRelay = (wait: number, mobile: boolean) =>
  0.58 + (mobile ? 0.15 : 0.3) * ease(seg(wait, 0.03, 0.12)) * (1 - ease(seg(wait, 0.38, 0.46)));

export function makeHandover(section: HTMLElement, wake: () => void) {
  const $ = <E extends Element = HTMLElement>(sel: string) => section.querySelector<E>(sel)!;
  const over = $<HTMLCanvasElement>('.over'), copy = $('.copy'), check = $('.check'), same = $('.check span');
  const waits = $('.waits'), since = $('.waits b'), hands = section.querySelectorAll<SVGPathElement>('.waits path');
  const sleepers = { 1: $<HTMLButtonElement>('.recipient .asleep'), [-1]: $<HTMLButtonElement>('.sender .asleep') };
  sleepers[1].addEventListener('click', wake);
  sleepers[-1].addEventListener('click', wake);

  let ctx = fit(over), W = 0, H = 0, blank = true, stamps: HTMLCanvasElement | null = null;
  let letters: string[] = [], cells: HTMLSpanElement[] = [], columns: number[] = [];
  let wide = 0, tall = 0, shown = '';   // the size of the clock's label, measured when its text changes

  /* The way into the hole, seen from the side: on the far half the letters pass
     behind it, and there their light comes around its edge. Points at equal
     steps, with the length up to each. */
  let way = { x: [0], y: [0], far: [0] }, wayKey = '';
  function makeWay(s: Scene) {
    const key = [s.hole.x, s.hole.y, s.edge, s.store.x, s.store.y, s.dir, s.W].map(Math.round).join();
    if (key === wayKey) return;
    wayKey = key;
    const out = Math.min(s.edge * 1.74, s.W / 2 - 8), lean = -0.3, c = Math.cos(lean), n = Math.sin(lean);
    way = { x: [], y: [], far: [] };
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS, a = Math.PI + TURNS * 2 * Math.PI * k, r = lerp(out, s.edge * 0.99, k ** 0.8);
      let x = Math.cos(a) * r, y = Math.sin(a) * r * 0.42;
      const behind = -Math.sin(a);
      if (behind > 0) { const f = bend(Math.hypot(x, y), s.edge * Math.sqrt(behind)); x *= f; y *= f; }
      const on = ease(seg(k, 0, 0.06));   // from the envelope onto the first circle
      way.x.push(lerp(s.store.x, s.hole.x + (x * c - y * n) * s.dir, on));
      way.y.push(lerp(s.store.y - 10, s.hole.y + x * n + y * c, on));
      way.far.push(i ? way.far[i - 1] + Math.hypot(way.x[i] - way.x[i - 1], way.y[i] - way.y[i - 1]) : 0);
    }
  }

  function drawLetters(s: Scene, from: number, to: number) {
    const { x, y, far } = way, long = far[STEPS], gap = s.mobile ? 7.2 : 8.6, run = s.t * (s.mobile ? 90 : 130);
    // a thread of light under the letters
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i += 5) if (far[i] >= from * long && far[i] <= to * long) ctx.lineTo(x[i], y[i]);
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,190,120,.09)'; ctx.stroke();

    stamps ??= makeStamps();
    const dpr = ctx.getTransform().a;
    let i = 0;
    for (let n = Math.floor(run / gap); ; n--) {
      const d = run - n * gap, u = d / long;   // letter n has come this far
      if (u > 1) break;
      if (u < from || u > to) continue;
      while (far[i + 1] < d && i < STEPS - 1) i++;
      const k = (d - far[i]) / (far[i + 1] - far[i] || 1), dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], l = Math.hypot(dx, dy) || 1;
      const size = lerp(lerp(0.5, 1, seg(u, 0, 0.08)), 0.66, seg(u, 0.3, 1)) * (s.mobile ? 0.86 : 1);
      const c = dx / l * size * dpr, s1 = dy / l * size * dpr, long1 = 1 + 1.5 * seg(u, 0.62, 1) ** 2;   // drawn out before the end
      ctx.setTransform(c * long1, s1 * long1, -s1, c, (x[i] + dx * k) * dpr, (y[i] + dy * k) * dpr);
      ctx.globalAlpha = Math.min(1, (u - from) * long / 24, (to - u) * long / 24 + (to === 1 ? 1 : 0));
      ctx.drawImage(stamps, columns[((n % columns.length) + columns.length) % columns.length] * CELL_W, Math.round(u * INKS) * CELL_H, CELL_W, CELL_H,
        -CELL_W / 6, -CELL_H / 6, CELL_W / 3, CELL_H / 3);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  }

  /** A light that travels from a to b on a bow, with what it says. */
  function pulse(a: Pt, b: Pt, bow: Pt, k: number, rgb: string, says = '') {
    if (k <= 0 || k >= 1) return;
    const on = (v: number) => ({ x: (1 - v) ** 2 * a.x + 2 * v * (1 - v) * bow.x + v * v * b.x, y: (1 - v) ** 2 * a.y + 2 * v * (1 - v) * bow.y + v * v * b.y });
    for (let i = 0; i < 26; i++) {
      const v = i / 26; if (v > k) break;
      const p = on(v); ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 6.28);
      ctx.fillStyle = `rgba(${rgb},${0.7 * Math.max(0, 1 - (k - v) * 1.6)})`; ctx.fill();
    }
    const p = on(k), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 15);
    g.addColorStop(0, 'rgba(255,250,240,1)'); g.addColorStop(0.22, `rgba(${rgb},.85)`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.28); ctx.fillStyle = g; ctx.fill();
    if (!says) return;
    ctx.font = "500 12px 'IBM Plex Mono'"; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = `rgba(${rgb},${Math.min(1, 6 * k, 6 * (1 - k))})`; ctx.fillText(says, p.x, p.y - 16);
  }

  return {
    /** The letters of the envelope that is on its way. */
    load(chars: string[]) {
      letters = chars; columns = chars.map((c) => B64.indexOf(c));
      const p = $('.copy p'); p.textContent = '';
      cells = chars.map((c) => { const el = document.createElement('span'); el.textContent = c; p.append(el); return el; });
    },

    paint(s: Scene) {
      const { wait, fly, fall, gate, store, phone, dir } = s;
      const on = wait > 0 && fall < 1;
      if (!on && blank) return;
      blank = !on;
      if (s.W !== W || s.H !== H) { ctx = fit(over); W = s.W; H = s.H; }
      ctx.clearRect(0, 0, W, H);

      /* our copy, and the check that it is the one that goes out */
      const drain = seg(fall, DRAIN[0], DRAIN[1]), left = seg(drain, 0, 0.5) * letters.length, now = checked(wait, letters.length);
      copy.style.opacity = String(on ? seg(wait, 0, 0.1) * (1 - seg(drain, 0.42, 0.52)) : 0);
      copy.style.maxWidth = `${s.capsule}px`;
      copy.style.transform = `translate(${store.x}px, ${store.y}px) translate(-50%, -50%) scale(${atRelay(wait, s.mobile)})`;
      cells.forEach((el, i) => {
        const c = i < left ? 'gone' : Math.abs(i - now) < 4 && now < letters.length + 6 ? 'hot' : i < now ? 'ok' : '';
        if (el.className !== c) el.className = c;
      });
      check.style.opacity = String(seg(wait, 0.08, 0.14) * (1 - seg(wait, 0.41, 0.47)));
      check.style.transform = `translate(${s.hole.x}px, ${s.under}px) translateX(-50%)`;
      const n = Math.min(letters.length, Math.floor(now));
      write(same, n < letters.length ? `· ${n} of ${letters.length} letters` : '· every letter the same ✓');

      /* the phone sleeps, the knock lights it, and it opens */
      const bed = sleepers[dir], asleep = wait > 0 && wait < 1;
      for (const el of [sleepers[1], sleepers[-1]]) {
        el.style.visibility = el === bed && asleep ? 'visible' : 'hidden';
        el.disabled = !(el === bed && wait > 0.2 && wait < 1);
      }
      const c = waited(wait), [since0, until] = TIMES[dir], m = Math.round((until - since0 + 1) ** c - 1), clock = since0 + m;
      if (asleep) {
        bed.style.opacity = String(dir === 1 ? 1 : seg(wait, 0, 0.07));   // Bob's is on show before: it goes dark first
        bed.style.setProperty('--lit', String(seg(wait, KNOCK[1] - 0.01, KNOCK[1] + 0.02)));
        bed.style.transform = `translateY(${-104 * ease(seg(wait, WAKE[0], WAKE[1]))}%)`;
        write(bed.querySelector('b')!, `${two(Math.floor(clock / 60) % 24)}:${two(clock % 60)}`);
        write(bed.querySelector('i')!, DAYS[Math.floor(clock / 1440) % 7]);
      }
      const door = { x: phone.x + phone.w * (s.mobile ? 0.5 + 0.2 * dir : 0.5 - 0.16 * dir), y: phone.y - 3 };
      const start = { x: gate.x + dir * (s.mobile ? 4 : 30), y: gate.y + (s.mobile ? 20 : -20) };
      const bow = s.mobile ? { x: gate.x + dir * 16, y: door.y - 30 } : { x: (start.x + door.x) / 2, y: Math.min(start.y, door.y) - 58 };
      pulse(start, door, bow, seg(wait, KNOCK[0], KNOCK[1]), '255,217,138');
      ring(ctx, door, seg(wait, KNOCK[1] - 0.005, KNOCK[1] + 0.07), 34, '255,217,138');

      /* the clock of the wait */
      waits.style.opacity = String(on ? seg(wait, 0.5, 0.56) * (1 - seg(fly, 0.03, 0.16)) : 0);
      write(since, span(m));
      const size = `${since.textContent!.length}/${W}`;
      if (size !== shown) { shown = size; wide = waits.offsetWidth; tall = waits.offsetHeight; }
      const wx = s.mobile ? clamp(gate.x - wide / 2, 8, W - 8 - wide) : gate.x + (dir === 1 ? 66 : -66 - wide);
      waits.style.transform = `translate(${wx}px, ${s.mobile ? gate.y - tall - 24 : Math.min(gate.y - 62, phone.y - tall - 12)}px)`;
      hands[0].style.transform = `rotate(${clock / 2}deg)`;
      hands[1].style.transform = `rotate(${clock * 6}deg)`;

      /* "got it", and the copy is drawn into the hole */
      const hip = { x: phone.x + phone.w * (s.mobile ? 0.5 : dir === 1 ? 0 : 1), y: s.mobile ? phone.y : phone.y + phone.h * 0.4 };
      pulse(hip, gate, s.mobile ? { x: gate.x, y: hip.y - 12 } : { x: (hip.x + gate.x) / 2, y: Math.min(hip.y, gate.y) - 30 }, seg(fall, GOT_IT[0], GOT_IT[1]), '174,228,255', 'got it ✓');
      if (drain > 0 && drain < 1) { makeWay(s); drawLetters(s, Math.max(0, 2 * drain - 1), Math.min(1, 2 * drain)); }
    },
  };
}
