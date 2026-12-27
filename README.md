<p align="center">
  <a href="https://fireplace.ignorelist.com/welcome/">
    <img src="docs/screens/hero.webp" alt="Umbra — messages only two people can read" width="840">
  </a>
</p>

<h1 align="center">Umbra</h1>

<p align="center">
  <strong>Messages only two people can read.</strong><br>
  End-to-end encrypted chat. Every message is sealed on your device with the
  Signal protocol before it touches the network — the server relays ciphertext
  and understands none of it.
</p>

<p align="center">
  <a href="https://fireplace.ignorelist.com/welcome/"><strong>Visit the landing page</strong></a>
  ·
  <a href="https://fireplace.ignorelist.com/"><strong>Open the app</strong></a>
</p>

---

## A scroll through the page

One message, followed from Bob's phone to Kate's — the whole page is that journey.

<table>
  <tr>
    <td width="50%">
      <img src="docs/screens/hero-key.webp" alt="The planet opened with Kate's key: twenty lit dots, everything else dark"><br>
      <sub><strong>Hold Kate's key.</strong> The planet is your own message, sealed by your browser: 16,384 dots, one per byte. Hold the key and only your words stay lit; all the rest was padding.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/ledger.webp" alt="A table: what your phone knows on the left, what our server holds on the right"><br>
      <sub><strong>You see the conversation. We see noise.</strong> The same facts from both ends, including what the server does have.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screens/journey-send.webp" alt="Press send — or just keep scrolling"><br>
      <sub><strong>01 — You send it.</strong> Press send yourself, or just keep scrolling; the page sends it for you.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/journey-waits.webp" alt="It waits for Kate: her phone is asleep, the sky turns, the clock runs"><br>
      <sub><strong>05 — It waits.</strong> The relay knocks, and the envelope stays until Kate's phone wakes. Tap it, or keep scrolling.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screens/journey-gone.webp" alt="Handed over. Then forgotten: our copy circles the relay's black hole three times"><br>
      <sub><strong>05 — Handed over, then forgotten.</strong> Once her phone has it, our copy goes three times around the relay's black hole and is gone.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/features.webp" alt="And the app has good manners: close-ups of its screens"><br>
      <sub><strong>Good manners.</strong> No phone number, no place in your photos, no gossip on the lock screen.</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="66%">
      <img src="docs/screens/outro.webp" alt="That's the whole story. We're just the courier."><br>
      <sub><strong>The whole story.</strong> The last relay is a black hole, ray-traced live in the visitor's browser.</sub>
    </td>
    <td width="34%">
      <img src="docs/screens/mobile-hero.webp" alt="Umbra landing on mobile"><br>
      <sub><strong>Fully responsive.</strong> Same journey, one hand.</sub>
    </td>
  </tr>
</table>

Every capture above is the page itself — type in the hero terminal and your
words are sealed as you write; they even ride along into the journey's chat
bubbles.

---

## What this repo is

The source of Umbra's landing page — the site's business card, served at
[`fireplace.ignorelist.com/welcome/`](https://fireplace.ignorelist.com/welcome/).

It's a single static page, built by hand:

- **Astro** (static output) + **Lenis** smooth scroll — no page framework, no
  GSAP, no 3D library. Fonts are served from our own site: opening the page
  tells no third party.
- **A real seal.** The hero terminal seals what you type with the recipe of the
  app's outer envelope (X25519, HKDF-SHA256, AES-256-GCM, always 16,384 bytes),
  in your browser. "Kate's key" is made in the tab and really opens it.
- **WebGL2, written by hand.** The hero planet draws that sealed message, one
  dot per byte. The black hole at the end follows one ray of light per pixel
  through curved space (Schwarzschild).
- **A scroll-driven *journey of a message***, ten screens long — a custom scroll-progress
  engine that walks one message from a sender's phone, through the relay, to the
  recipient, seal intact the whole way. Write in the phone composer and send it
  yourself; scroll back up and the answer plays the whole way in mirror.
- **The relay is a black hole**, on a plain 2D canvas: it bends the light of the
  dots and stars behind it, and it is where the relay's copy ends.

The Umbra app itself (Flutter PWA + NestJS backend) lives in the main
[`Lentach/Fireplace`](https://github.com/Lentach/Fireplace) repository.

## Content honesty rules (do not regress)

The page makes no claim the product can't back:

- No fake trust signals — no download counts, no testimonials.
- "Public source", **not** "open source" — there is no LICENSE file yet; upgrade
  the wording only after adding one.
- The relay machine transforms nothing: same ciphertext in, same ciphertext out.
- Every message flies as a capsule of one size, because the app pads each one to
  16,384 bytes.
- "This one is real" stands beside the terminal only while it is: a browser that
  cannot do the seal shows random bytes, and the line goes.
- The table's server column is checked against the app's server code. A change
  there that makes a row untrue changes the row.
- Section 05 shows what the server does: the wake-up says "a message came" and
  nothing else, the message is kept until the phone confirms it, 31 days at most,
  and then the row is deleted.

## Repository layout

| Path | What it is |
| --- | --- |
| `src/pages/index.astro` | The whole page: nav, hero, journey, ledger, features, outro, contact |
| `src/scripts/encrypt.ts` | Hero terminal: seals what is typed, opens it while Kate's key is held |
| `src/scripts/seal.ts` | The app's outer seal in WebCrypto |
| `src/scripts/globe.ts` | Hero globe: motion, stars, arcs (drag to rotate, Ctrl+scroll to zoom) |
| `src/scripts/planet.ts` | Its 16,384 dots on the graphics card, one per sealed byte |
| `src/scripts/journey.ts` | The spine: scroll-driven journey of a message; interactive send |
| `src/scripts/handover.ts` | Its section 05: letter check, the wait, the knock, the copy that falls |
| `src/scripts/shell.ts` | The relay: cage of dots, its black hole, the ports |
| `src/scripts/ledger.ts` | Things that play once when they scroll in |
| `src/scripts/blackhole.ts` | The ray-traced black hole behind the last headline |
| `src/scripts/contact.ts` | Contact form |
| `src/scripts/util.ts` | Shared math/canvas helpers |
| `src/styles/landing.css` | All styling |
| `brand/` | Logo sources (SVG + rendered PNGs) |

## Local dev

```bash
npm install
npm run dev        # http://localhost:4321/welcome
npm run build && npm run preview
```

## Deploy

```powershell
.\deploy-landing.ps1
```

Builds, uploads to a staging dir on the VM, atomic-swaps into the nginx-served
directory, and verifies the live URL + asset hashes. One-time nginx setup and
operational details: [`CLAUDE.md`](CLAUDE.md).

<details>
<summary>nginx block (one-time server setup)</summary>

Add to the host config, alongside the existing blocks (landing assets live
under `/welcome/assets/`):

```nginx
location = /welcome { return 301 /welcome/; }
location ^~ /welcome/ {
    alias /home/ubuntu/fireplace/landing-build/;
    index index.html;
}
```

No `try_files` on purpose — `alias` + `try_files` is an nginx footgun and a
single static page needs no SPA fallback. Then `sudo nginx -t && sudo
systemctl reload nginx`. Subsequent deploys are file-only, no reload needed.

</details>

---

<p align="center">
  Built by one guy. Sealed on your device. <a href="https://fireplace.ignorelist.com/welcome/">See for yourself.</a>
</p>
