# 2026-12-27 — Landing page: true to today's app, real seal, two WebGL2 pictures

Merged as PR #5 (`e75d533`) and live since 2026-12-27, 05:53 UTC.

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
- **Section 05 is a scene now** (`handover.ts`): the envelope that came in is checked
  letter by letter against the one that goes out, it waits while days pass, an empty
  knock lights Kate's phone, a tap (or more scrolling) wakes it, and once it says
  "got it" our copy goes three times around the relay's black hole and is gone. The
  reply plays the same on Bob's side. The tuned acts keep their speed.
- **The relay's own black hole** (`shell.ts`): dots and stars behind it are bent
  around its edge, and it is seen empty for the first time. What changed at its
  circles, which the owner calls perfect:
  - the glowing ring keeps its size and colour, but its light is new: the bright
    side fades instead of ending in two cuts, fine strands run along it, and it is
    2.8 px wide all around (before: 2.4, and 3.4 on the bright side). While it
    swallows our copy it burns brighter;
  - the ring of the small closed hole likewise: 1.9 px all around (before: 1.6, and
    2.2 on the bright side), with fewer strands;
  - the two dashed circles are as before while the relay is open. While our copy
    falls the core is drawn at .62 of its size, and there they are brighter (alpha
    .42 and .27 instead of .13 and .07);
  - the three sparks around the small hole are as before.
  - The way back: `drawHorizon`, `drawSingularity` and `glowArc` from `c6000fb`, and
    no `.core.empty .ring`.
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
- Journey on a CPU slowed down six times, phone size: 34 to 100 fps, section 05 54 to
  58 (the page before: 28 to 46).
- A second message after a reply; the skip button.
- Turning around in the middle of section 05, going on again and jumping out of it,
  for the message and for the reply, at desktop and phone size: every state as in
  the first pass, and nothing of the scene stays visible outside it.

- After the release: every file on the live address is the built one; the whole page
  once through at desktop and phone size without an error, and no report against the
  Content-Security-Policy.

## Release

- The steps of `deploy-landing.ps1` by hand, from a clean checkout of `master`; its
  build was the tested one byte for byte. The files were compared on the server
  before the swap.
- The page of 29 August is kept on the server as `~/landing-rollback-c6000fb`. Way
  back: move `~/fireplace/landing-build` aside and that folder into its place.

## Not checked

- Real phones, Safari, Firefox.

## Traps

- Chrome gives a covered window about one animation frame a second. Two
  measurements and one screenshot were wrong before the tab was brought to the front.
- `failIfMajorPerformanceCaveat` does not catch Chrome started with SwiftShader, so
  the black hole also watches its own frame rate.
- Writing the same `textContent` again still costs a layout: 84 spans per frame were
  a good part of the old page's slowness.
