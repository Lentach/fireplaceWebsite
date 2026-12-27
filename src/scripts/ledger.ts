// Below the journey: things that play once, when they scroll in. The finished
// state is in the HTML and CSS, so without JavaScript nothing is missing.
import { B64, rnd } from './util';

const SEAL_MS = 850;

/** A cell of the "our server" column settles out of noise into its text. */
function seal(cell: HTMLElement) {
  const text = cell.textContent!;
  const start = performance.now();
  const settle = Array.from(text, () => 150 + Math.random() * (SEAL_MS - 150));
  const tick = () => {
    const t = performance.now() - start;
    cell.textContent = Array.from(text, (c, i) => c === ' ' || t >= settle[i] ? c : rnd(B64)).join('');
    if (t < SEAL_MS) requestAnimationFrame(tick);
  };
  tick();
}

export function initReveals() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      io.unobserve(el);
      if ('seal' in el.dataset) seal(el);
      else el.classList.add('in');
    }
  }, { rootMargin: '0px 0px -15% 0px' });
  document.documentElement.classList.add('reveals');
  document.querySelectorAll('[data-seal], [data-in]').forEach((el) => io.observe(el));
}
