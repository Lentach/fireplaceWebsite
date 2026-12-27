// Hero demo: what is typed here is sealed for real, in this browser, by the
// app's own recipe (seal.ts), and shown as our server would hold it: a random
// address, no sender, 16,384 bytes. Kate's key exists in this tab only; while
// its button is held the message is opened with it. The globe draws the sealed
// bytes (fp:sealed) and the key (fp:key). Until somebody types, the field plays
// short examples by itself.
import { BLOB_BYTES, mintRecipient } from './seal';
import { autoGrow, B64, fake, rafOnScreen, rnd } from './util';

const HINT = 'type your own secret';
const EXAMPLES = ['hi', 'the door code is 4471', 'yes. a thousand times'];
const SHOWN = 200;   // characters of the body on screen; the CSS cuts them to two full lines

export function initEncrypt(root: HTMLElement) {
  root.classList.add('enc-terminal');
  root.innerHTML = `
    <div class="enc-label-row">
      <label for="terminal-plain">Plaintext · your phone</label>
      <span class="enc-count"></span>
    </div>
    <div class="enc-port">
      <span class="enc-prompt" aria-hidden="true">›</span>
      <textarea id="terminal-plain" rows="1" spellcheck="false" autocomplete="off" placeholder="${HINT}" maxlength="120"></textarea>
      <button class="enc-done" type="button">Done</button>
    </div>
    <div class="enc-ends">
      <div class="server-line">
        <span class="enc-tag">What our server stores</span>
        <dl class="env">
          <dt>to</dt><dd>${fake(8)}, random</dd>
          <dt>from</dt><dd>no such field</dd>
          <dt>size</dt><dd>16,384 bytes, always</dd>
          <dt>kept</dt><dd>until delivered</dd>
        </dl>
        <code class="cipher" aria-hidden="true"></code>
      </div>
      <div class="kate-line" aria-live="polite">
        <span class="enc-tag">On Kate's phone</span>
        <p class="opened"></p>
        <p class="padding"></p>
      </div>
    </div>
    <div class="enc-foot">
      <button class="enc-key" type="button" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7.5 11.9 9.75v4.5L8 16.5 4.1 14.25v-4.5zM11.9 12H20.5M17 12v3.5M20.5 12v2.5"/></svg>Hold Kate's key
      </button>
      <p>This one is real: your browser seals it by the app's own recipe. <span class="planet-line">The planet is the result, 16,384 dots, one for every byte.</span></p>
    </div>`;
  const $ = <E extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<E>(sel)!;
  const input = $<HTMLTextAreaElement>('textarea');
  const count = $('.enc-count');
  const port = $('.enc-port');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cells = Array.from({ length: SHOWN }, () => {
    const el = document.createElement('span');
    $('.cipher').appendChild(el);
    return { el, final: '', settleAt: 0 };
  });

  // Without X25519 or a secure page there is nothing real to show or to open:
  // the body is random bytes then, and the line that says otherwise goes.
  const kate = mintRecipient().catch(() => { root.classList.add('mock'); return null; });
  let blob = new Uint8Array(BLOB_BYTES), turn = 0;

  async function seal(text: string) {
    count.textContent = characters(text);
    const mine = ++turn;
    const next = await (await kate)?.seal(text) ?? crypto.getRandomValues(new Uint8Array(BLOB_BYTES));
    if (mine !== turn) return;   // a later keystroke is already sealed
    blob = next;
    document.dispatchEvent(new CustomEvent('fp:sealed', { detail: blob }));
    const body = btoa(String.fromCharCode(...blob.subarray(0, SHOWN * 3 / 4))).replaceAll('+', '-').replaceAll('/', '_');
    const now = performance.now();
    cells.forEach((c, i) => {
      c.final = body[i];
      c.settleAt = reducedMotion ? 0 : now + 60 + Math.random() * 420;
    });
  }

  /* Kate's key: open while it is held */
  const key = $<HTMLButtonElement>('.enc-key');
  let held = false;
  async function hold(on: boolean) {
    if (on === held) return;
    held = on;
    if (on) {
      const text = await (await kate)!.open(blob);
      if (!held) return;
      $('.opened').textContent = text || '(nothing)';
      $('.padding').textContent = `${characters(text)}. The rest of the 16,384 bytes was padding and seal.`;
      document.dispatchEvent(new CustomEvent('fp:key', { detail: new TextEncoder().encode(text).length }));
    } else {
      document.dispatchEvent(new CustomEvent('fp:key', { detail: null }));
    }
    root.classList.toggle('open', on);
    key.setAttribute('aria-pressed', String(on));
  }
  key.addEventListener('pointerdown', (e) => { key.setPointerCapture(e.pointerId); void hold(true); });
  for (const end of ['pointerup', 'pointercancel', 'blur']) key.addEventListener(end, () => void hold(false));
  key.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    void hold(true);
  });
  key.addEventListener('keyup', () => void hold(false));
  // a screen reader can press but not hold: its press toggles
  key.addEventListener('click', (e) => { if (e.detail === 0) void hold(!held); });
  key.addEventListener('contextmenu', (e) => e.preventDefault());

  // The example lives in the PLACEHOLDER: the field stays empty, so nothing
  // half-played can reach the journey, which shares this draft (fp:plain).
  let example = 0, typed = 0, erasing = false, nextAt = 0;
  const play = (now: number) => {
    if (now < nextAt) return;
    const text = EXAMPLES[example];
    if (erasing) {
      typed--;
      nextAt = now + 28;
      if (typed === 0) { erasing = false; example = (example + 1) % EXAMPLES.length; nextAt = now + 500; }
    } else {
      typed++;
      nextAt = now + 60 + Math.random() * 70;
      if (typed === text.length) { erasing = true; nextAt = now + 2600; }
      void seal(text.slice(0, typed));
    }
    input.placeholder = `${text.slice(0, typed)}|`;
  };
  if (reducedMotion) {
    input.placeholder = EXAMPLES[1];
    void seal(EXAMPLES[1]);
  }

  // Done dismisses the keyboard (mobile has no other exit — Enter is swallowed
  // to keep the box one line). It works on POINTERDOWN, not click: iOS Safari
  // only honors a programmatic blur() from inside a real touch gesture, and a
  // click on the pill with the keyboard up doesn't fire reliably. preventDefault
  // keeps the button from taking focus — otherwise Android holds
  // .enc-port:focus-within through the button itself and the pill never hides.
  // Once the pill hides mid-gesture the trailing click retargets to the port —
  // swallow it for a beat so it can't refocus the field and reopen the keyboard.
  const done = $<HTMLButtonElement>('.enc-done');
  let doneAt = 0;
  port.addEventListener('click', () => {
    if (performance.now() - doneAt < 500) return;
    input.focus();
  });
  done.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    doneAt = performance.now();
    input.blur();
    // iOS: once the pill hides mid-gesture, the tap's SYNTHESIZED click
    // retargets to whatever sits under the finger — usually the textarea
    // itself, which the browser then focuses NATIVELY (the doneAt guard only
    // stops the programmatic focus in the port click handler, not this).
    // Kill the gesture's own touchend so the click never synthesizes, and
    // hold the field readonly for a beat — a readonly field can never reopen
    // the keyboard, whatever manages to refocus it.
    if (e.pointerType === 'touch') {
      input.readOnly = true;
      setTimeout(() => { input.readOnly = false; }, 700);
      const swallow = (te: TouchEvent) => { te.preventDefault(); };
      document.addEventListener('touchend', swallow, { capture: true, passive: false, once: true });
      // a gesture that turns into a scroll ends in touchcancel — drop the
      // pending swallow so the NEXT unrelated tap isn't eaten
      document.addEventListener('touchcancel', () => {
        document.removeEventListener('touchend', swallow, true);
      }, { capture: true, once: true });
    }
  });

  rafOnScreen(root, () => {
    const now = performance.now();
    if (!reducedMotion && !held && input.value === '' && document.activeElement !== input) play(now);
    for (const c of cells) {
      if (c.settleAt > now) { c.el.textContent = rnd(B64); c.el.className = 'hot'; }
      else if (c.settleAt >= 0) { c.el.textContent = c.final; c.el.className = ''; c.settleAt = -1; }
    }
  });
  input.addEventListener('focus', () => {
    typed = 0; erasing = false; nextAt = 0;
    input.placeholder = HINT;
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
  input.addEventListener('input', () => {
    if (input.value.includes('\n')) input.value = input.value.replace(/\n+/g, ' ');
    autoGrow(input);
    void seal(input.value);
    document.dispatchEvent(new CustomEvent('fp:plain', { detail: input.value }));
  });
  document.addEventListener('fp:clear', () => {
    if (document.activeElement === input) return;
    input.value = '';
    autoGrow(input);
  });
}

/** Counted as people do: an emoji is one. */
function characters(text: string) {
  const n = Array.from(text).length;
  return `${n} character${n === 1 ? '' : 's'}`;
}
