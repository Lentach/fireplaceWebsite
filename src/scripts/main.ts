import Lenis from 'lenis';
import { initGlobe } from './globe';
import { initEncrypt } from './encrypt';
import { initJourney, trackAt } from './journey';
import { initContact } from './contact';
import { initReveals } from './ledger';
import { initBlackHole } from './blackhole';
import { webgl } from './util';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* smooth scroll — Lenis animates native window scroll, so the journey engine's
   scrollY reads stay correct; Lenis ignores ctrl+wheel (globe zoom unaffected) */
const lenis = new Lenis();
function raf(time: number) {
  lenis.raf(time);
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

/* the planet and the black hole need the graphics card; the page is laid out
   for them only where they can be drawn */
if (webgl(document.createElement('canvas'))) document.documentElement.classList.add('webgl');

/* hero globe + encrypt demo */
const globeCanvas = document.querySelector<HTMLCanvasElement>('.hero canvas');
if (globeCanvas) initGlobe(globeCanvas);
document.querySelectorAll<HTMLElement>('[data-encrypt]').forEach(initEncrypt);

/* contact form (section before the footer) */
const contact = document.querySelector<HTMLElement>('.contact');
if (contact) initContact(contact);

if (!reduce) initReveals();

/* journey */
const journey = document.querySelector<HTMLElement>('.journey');
// tapping the sleeping phone in 05 scrolls on, slowly enough to watch the envelope fly
if (journey) initJourney(journey, (y) => lenis.scrollTo(y, { duration: 3.4, easing: (k) => k * k * (3 - 2 * k), immediate: reduce }));

/* clicking the wordmark refreshes the page (owner request) */
document.querySelector<HTMLElement>('nav .mark')?.addEventListener('click', () => location.reload());

/* skip — a photon-pulse chevron in ONE fixed spot, the bottom-RIGHT corner (a
   peripheral control, not a central journey cue: dead-center it got mis-tapped).
   Bidirectional: ↓ skips forward to the two-device reply finale ("07 / Kate's
   turn"); once there it flips to ↑ and jumps back to the start. Hidden through the
   middle stretch, where the recipient flies through / docks in the corner. */
const skip = document.querySelector<HTMLButtonElement>('.skip-tour');
if (skip && journey) {
  const range = () => journey.offsetHeight - innerHeight;
  const rawOf = () => (scrollY - journey.offsetTop) / range();
  // the two-device reply finale sits near the tail of the track
  const finaleY = () => journey.offsetTop + range() * trackAt(0.97);
  skip.addEventListener('click', () => {
    if (rawOf() > trackAt(0.955)) lenis.scrollTo(journey.offsetTop, { offset: 0 });   // ↑ back to the start
    else lenis.scrollTo(finaleY(), { offset: 0 });                            // ↓ to the reply
  });
  const syncSkip = () => {
    const raw = rawOf();
    const up = raw > trackAt(0.955) && raw < 1;             // at the reply finale → ↑
    const down = raw > trackAt(0.02) && raw < trackAt(0.66);   // the start (Bob) + mid-tour → ↓ to the reply finale
    skip.classList.toggle('show', up || down);
    skip.classList.toggle('up', up);
    skip.setAttribute('aria-label', up ? 'Back to the start' : 'Skip to the reply');
  };
  syncSkip();
  window.addEventListener('scroll', syncSkip, { passive: true });
}

/* outro: the last relay, ray-traced */
const outCanvas = document.querySelector<HTMLCanvasElement>('.outro canvas');
const outText = document.querySelector<HTMLElement>('.outro .content');
if (outCanvas && outText) initBlackHole(outCanvas, outText);

