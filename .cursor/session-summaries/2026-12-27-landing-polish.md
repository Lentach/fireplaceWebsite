# 2026-12-27 — Landing page: true to today's app, real seal, two WebGL2 pictures

Branch `feat/landing-polish` from `c6000fb`. Not merged, not deployed.

## What changed

- **Text brought up to date with the app.** The old page showed the `3:` PreKey
  envelope, timestamps in the relay's rows and a message whose size followed its
  text. Today every message is 16,384 bytes, goes to a random address and has no
  sender field. Captions 02 to 06, the relay rows and the flying capsule follow that.
- **New table** "You see the conversation. We see noise.": the same facts on the
  phone and on the server, including what the server does have.
- **New close-ups** "And the app has good manners.", drawn from the app's screens.
- **Hero terminal seals for real** (`seal.ts`), and "Hold Kate's key" opens it. The
  hero planet (`planet.ts`) is that sealed message, one dot per byte.
- **Outro**: a ray-traced black hole (`blackhole.ts`).
- Fonts come from our own site; the page makes no request to a third party.
- Small text is larger and has more contrast. On short windows the whole terminal
  fits into the first view.
- Contact form: the reply field may hold a name from the app; after sending it says
  "Sent ✓ thank you" ("sealed away" was not true, the form is no encrypted chat).
- **Old bug fixed:** at the end of the journey the invisible relay layer lay over
  Kate's composer and took the taps. It is in the `pointer-events: none` rule now.
- New share card `public/og.jpg`, rendered from the page's own black hole. The new
  file name makes chat apps fetch it again.

## Checked

- The app's `QueueSeal` opens a message sealed by the page, and the page opens one
  sealed by the app; a changed byte is refused.
- Chrome at 1440x900, 1213x693, 1366x650, 1920x1080, 820x1180, 390x844, 360x740.
- Key held by mouse, finger, keyboard and screen-reader press; empty, 118-character,
  emoji and Polish text; a swipe that starts on the key scrolls the page.
- Without WebGL2, without X25519, without JavaScript, with reduced motion.
- Worst case (Chrome drawing on the processor): the outro becomes a still picture
  after about two seconds and the page then runs at 66 fps (the page before: 24).

## Not checked

- Real phones, Safari, Firefox.

## Traps

- Chrome gives a covered window about one animation frame a second. Two
  measurements and one screenshot were wrong before the tab was brought to the front.
- `failIfMajorPerformanceCaveat` does not catch Chrome started with SwiftShader, so
  the black hole also watches its own frame rate.
