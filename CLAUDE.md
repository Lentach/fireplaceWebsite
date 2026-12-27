# CLAUDE.md — Umbra landing (`/welcome`)

Standalone repo for the Umbra marketing page at
`https://fireplace.ignorelist.com/welcome/`. Extracted from the
`Lentach/Fireplace` monorepo on 2026-07-22 (git history preserved).
The Umbra PWA + backend live in the main repo — never touch `/` on the VM.

## Ground rules

- Code wins over docs — when source conflicts with docs, trust source, fix the doc.
- Change only what was asked; read files before editing; never guess names.
- Owner verifies on a physical phone; deploy is how they test. Iterate small.

## Stack & layout

- Astro **static** (`output: static`, `base: '/welcome'`, `outDir: dist`), Astro 7.x.
- Lenis smooth-scroll + hand-rolled canvas modules (no GSAP).
- `src/pages/index.astro` — the entire page. `src/scripts/journey.ts` — the
  scroll-driven spine (1066vh, sticky stage, mobile `<1000px`). All modules:
  the table in README.md.
- The hero modules talk through document events: `fp:sealed` (the 16,384 bytes,
  `encrypt.ts` → `globe.ts`), `fp:key` (bytes of text while Kate's key is held,
  `null` when it is let go), `fp:plain` / `fp:clear` (draft shared with the journey).
- `seal.ts` must stay byte-compatible with the app's `QueueSeal`
  (`frontend/lib/services/box/queue_seal.dart` in `Lentach/Umbra`). After a change
  on either side: seal in the page and open with `QueueSeal`, then the other way round.
- Content honesty rules in README.md (no fake trust signals, "public source").
- The page has one door, "Open Umbra" (owner, 2026-12-27): no install section, no
  store button, APK, QR code or steps.

## Journey

- `p` (0..1) drives every act, and their lengths are tuned by the owner over many
  rounds: never stretch them. Section 05 needs more room, so `place()` puts two
  stretches of extra track between the acts, where `p` rests and `wait` or `fall`
  runs. Change `WAIT` or `FALL` only together with the height of `.journey` in
  `landing.css` (100vh + 700vh × `LEN`).
- A reply runs `p` backwards and meets both stretches on Bob's side. Captions take
  another range then (`data-reply`), and `.there` / `.back` swap the names.
- The relay's black hole is the owner's favourite, "3 circles around it are perfect":
  the glowing ring and the two dashed ones inside it (`.ring.r1`, `.r2`); the small
  one has three sparks. Before a change to how they look, show him before and after.
  The ray-traced one belongs to the outro only.
- Slow phones: draw many small things through `makeSpecks()` (few strokes), turned
  letters from the stamp sheet in `handover.ts`, text through `write()`, and read
  sizes before the first write of a frame. One fill per dot and one `fillText` per
  turned letter took the scene to 9 fps on a CPU slowed down six times; now it is
  over 50.

## Graphics

- Both WebGL2 canvases go through `webgl()` in `util.ts`. Without a graphics card
  the class `webgl` is missing on `<html>` and the CSS lays the page out without them:
  850 plain dots, a short outro, no sentence about the planet or the ray tracing.
- `blackhole.ts` paces itself: under 25 fps it drops resolution, then stands still.
  To see that, start Chrome with `--use-angle=swiftshader --enable-unsafe-swiftshader`.
- `prefers-reduced-motion`: planet and hole are drawn once, the key opens at once.
- A phone takes the graphics memory of a sleeping page. On `webglcontextrestored`
  everything is made again, extensions too, and a still picture is painted again.
  Test: `gl.getExtension('WEBGL_lose_context')`, `loseContext()`, `restoreContext()`,
  for the moving, the reduced-motion and the paced-down picture.
- Animation frames stop in a covered browser window: bring the tab to the front
  before a screenshot or a frame-rate measurement.

## Build / dev (Windows dev PC)

- Build: `cmd.exe /c "npm run build"` (bare `npm` may fail to spawn from agents).
- Preview: `npm run preview` → `http://localhost:4321/welcome/`.
- Astro minifies with backtick template literals — grep built bytes accordingly.

## Deploy

`.\deploy-landing.ps1` (PowerShell, from repo root): `npm ci` → build → scp to
VM staging → guarded atomic swap into `~/fireplace/landing-build/` (nginx alias)
→ verifies 200s. VM: `ubuntu@51.68.138.13`.

- **GOTCHA 1:** stop any running preview/dev server first — `npm ci` hits EPERM
  on rollup binaries and can ship a STALE dist.
- **GOTCHA 2:** after deploy, curl-verify the LIVE asset bytes changed (hash in
  `/welcome/` HTML), don't trust the script's VERIFIED lines alone.
- nginx one-time setup: README.md. File-only deploys need no nginx reload.

## Mobile keyboard-dismiss lore (hard-won, do not regress)

- iOS Safari only honors programmatic `blur()` from inside a REAL touch
  gesture; `click` on fixed/overlay elements with the soft keyboard up is
  unreliable. All "Done" dismiss controls act on **`pointerdown`**
  (+ `preventDefault` so the button never steals focus — Android otherwise
  holds `:focus-within` open through the button itself).
- Headless Chromium has no soft keyboard: prove dismiss via trusted
  `elementHandle.tap()` (mobile+touch viewport) → `activeElement` leaves the
  textarea. Synthetic `dispatchEvent` (isTrusted:false) is NOT proof.
- Controls: `.enc-done` (hero terminal, `encrypt.ts`) and `.kb-done`
  (journey compose pill, `journey.ts` — `releaseKb()` + 600ms refocus suppress).

## Session end

Write a short session note in `.cursor/session-summaries/` (create if absent)
when doing multi-step work, mirroring the main repo's habit.
