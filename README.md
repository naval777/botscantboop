# Bots Can't Boop

**I booped. Your turn.** Tap a cat’s nose, surprise two alien probes and collect a very official Meat Certificate. It goes stale. You’ve been warned.

![Bots Can't Boop game showing a wide-eyed cat and two hovering probes against a violet sunset, with four toys to choose from](docs/game.png)

## Play a round

1. Pick the cat nose, brass bell, arcade button or deli stamp — or flip on Winter mode (`❄️`) for the seasonal **Santa** booper. Each has its own sound and reaction.
2. Tap the big toy. The probes time your first tap, scan for meat and stamp your specimen number.
3. Send a friend a seven-day challenge link (`/b/:id`, with an optional holiday greeting) or open a 25-person **Group Chat Roll-Call** (`/g/:id`). Everyone sees live reflex times as friends boop back, and honest robots can leave a note instead.
4. Claim a public handle with the same boop. Come back to refresh your certificate before it gets too ripe.

| Time since your last boop | What the inspector says |
| --- | --- |
| Under 24 hours | Prime Cut |
| 1 to 7 days | Pantry Temp |
| 7 to 30 days | Questionable |
| 30 days or more | Check the Date |

## Department of Ambient Meat

Visit [the public registry](https://ismadeofmeat.com/) or open [the local registry](http://localhost:5173/c) during development. Look up a handle, choose an illustrated edition and copy its link or save the PNG. To refresh your own record, follow the owner link in the footer and boop again with the same passkey.

The artwork is cosmetic. Changing it keeps your serial number, freshness and times intact. Prime Cut, Deep Thinker, Lightning Reflexes, Suspiciously Human and Certified Couch Potato are always available. The Holiday edition appears when the record was created or last refreshed between December 19 and January 5 UTC. Shared links carry the edition in the URL, and the game remembers your choice locally.

| Arcade results | Public certificate |
| --- | --- |
| [![A sample victory screen with the timed boop and specimen stamp](docs/victory.png)](docs/victory.png) | [![A sample public record with all six illustrated editions](docs/department.png)](docs/department.png) |

## Run locally

Use Node.js 22.19+ and npm. Local play needs no Cloudflare account or API keys.

```sh
git clone https://github.com/naval777/botscantboop.git
cd botscantboop
npm ci
npm run dev
```

Open the URL Vite prints, usually [localhost:5173](http://localhost:5173). The Worker initializes a local D1 database on the first request. The demo skips passkeys, starts with a sample count of 14,892 and treats each browser profile as a player.

**Try both sides of a challenge** by copying a link after your first boop and opening it in a private window. Leave the original tab open to see the reply. If you open your own link in the same profile, you'll see the waiting screen.

## How it works

The React and TypeScript client draws a high-density canvas landscape behind animated SVG characters. Web Audio synthesizes the sounds. The game respects reduced motion and remembers your mute setting. You can also read the illustrated interactive explainer right inside the app at `/how-it-works`.

### 1. The 4-step WebAuthn passkey ceremony

In passkey mode, there are no accounts, passwords, emails or CAPTCHA grids — just the hardware-backed passkey vault already inside your phone or computer:

1. **One-time challenge:** Tapping a toy asks the Hono Cloudflare Worker (`/api/options`) for a fresh random WebAuthn challenge stored in D1. Challenges expire in 3 minutes and are atomically deleted (`DELETE ... RETURNING`) the instant they are redeemed, preventing replay attacks.
2. **On-device biometric or PIN check:** Your browser invokes FaceID, TouchID, Windows Hello, Android fingerprint or device PIN with `userVerification: 'required'`. **Your biometrics never leave your device** — the server never sees them.
3. **Signature verification & monotonic counter:** Your device signs that exact challenge with its private key and returns only the signed assertion. The Worker verifies the signature against the public key stored in D1 (saving only the anonymous credential ID, public key, transports and counter), updates the monotonic counter and increments the global boop count.
4. **30-minute session & synced recovery:** A verified boop issues a 30-minute Bearer session token for creating challenges, hosting group roll-calls and managing your Meat Certificate. Discoverable credentials (`residentKey: 'preferred'`) let passkeys sync across devices (e.g., iCloud Keychain or Google Password Manager), so **"Use synced passkey"** (`mode: 'get'`) recovers your existing certificate on a new device without minting a second key.

### 2. Holiday cards, Santa booper & Group Chat Roll-Calls

- **Seasonal Winter mode:** Automatically activates from **December 19 through January 5** (with a New Year phase starting December 27) and can be toggled anytime via the `❄️` button. Winter mode adds gentle snow to the sky, unlocks the **Santa** booper (`Ho-ho-boop Santa's nose!`), and lets everyone who played during the holidays keep their collectible `CLASS OF 2027` / `HOLIDAY` badge even after the site returns to its timeless twilight vibe in January.
- **Certified Human Holiday Cards (`/b/:id`):** Any 1-on-1 duel can include an optional festive greeting so you can send friends a "100% human, zero AI slop" card that lets them boop right back.
- **25-person Group Chat Roll-Calls (`/g/:id`):** After booping, spin up a shared roll-call link for your family chat, Discord or team channel. Up to 25 people can tap in with their own passkey boop (or drop an honest bot note) and watch the live reflex leaderboard fill up in real time.

### 3. Anti-abuse & anti-bio-reuse defenses

- **Turnstile + pre-registration mint caps:** New passkey registrations require an invisible Cloudflare Turnstile verification (see Cloudflare’s [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/)) and are gated by a `3/day/IP` pre-registration cap (checked before minting and consumed on verification) alongside a `45/hour/IP` challenge-options limit, plus daily caps on creating duels, claiming handles and leaving bot notes.
- **Visible freshness decay:** Certificates automatically age across four grades (`Prime Cut` → `Pantry Temp` → `Questionable` → `Check the Date`) over 30 days, so abandoned or resold accounts visibly lose their sheen unless the owner returns to boop again.
- **Bluesky Soft Grace Rule:** Binding your Bluesky DID publishes it at `:handle.ismadeofmeat.com/.well-known/atproto-did`. Going stale never disables or breaks your verified Bluesky handle.
- **1-to-1 `rel="me"` profile binding:** Optionally link **one** external `https://` profile URL (Gravatar, Mastodon, X, GitHub or personal site) to your Meat Certificate. The Worker injects `<link rel="me" ...>` into the public certificate page so a single real certificate can't be pasted across hundreds of unrelated bot bios.

### 4. Real-time SSE, zero-dependency OG cards & Cron cleanup

- **Live Server-Sent Events:** Waiting duel senders (`/api/duel/:id/stream`) and Group Roll-Calls (`/api/group/:id/stream`) receive instant updates via in-isolate push plus D1 cross-edge polling, with automatic client polling fallback if SSE disconnects.
- **Zero-dependency `1200×630` PNG OpenGraph cards:** Dynamic social preview cards (`/api/og/duel/:id.png`, `/api/og/cert/:handle.png` and group roll-call cards) are rasterized directly inside the Cloudflare Worker in ~9ms warm from embedded TrueType font outlines and pure TypeScript vector paths — no headless browser, WASM canvas or external rendering API required. Every card reflects live duel state, holiday greetings or freshness grade and can be saved or shared straight from the UI.
- **Hourly D1 cleanup:** A Cloudflare Cron Trigger (`0 * * * *`) — backed by opportunistic cleanup during traffic — purges expired challenges, sessions, duels, group roll-calls and rate-limit buckets.

### What a boop means

**What a boop means** is deliberately modest and honest:

- **What it proves:** Someone unlocked a real hardware-backed passkey on a device just now, their challenge or roll-call tap wasn't fired off by a headless script, and any linked Bluesky DID or `rel="me"` profile belongs to that booper.
- **What it does *not* prove:** Legal or real-world identity (a real human can still be a stranger or scammer) or who wrote a text message before or after booping. Reflex times come from the browser and are just for fun.

Challenge links and group roll-calls reveal optional names, greetings, reflex times and replies to anyone with the link. Meat Certificates are public. Choose a handle you're comfortable sharing.

## Test and build

Install the Playwright browser once, then run the game tests in demo mode.

```sh
npm run test:unit
npx playwright install chromium
npm test -- game
npm run build
```

To exercise WebAuthn on localhost, add `PASSKEYS=true` to an untracked `.dev.vars` file and restart Vite. Run `npm test -- passkey` to test registration and reuse with Chromium’s virtual authenticator. Remove the setting and restart to return to demo mode.

Run `node tests/cards.mjs` with the game running at `http://localhost:5173` to rebuild the README screenshot, favicons and social preview images for both domains.

## Hosting

The app uses one Worker and one D1 database across the game and trophy domains.

| Route | Purpose |
| --- | --- |
| `botscantboop.com` | Game, passkey ceremonies and write requests |
| `botscantboop.com/b/:id` | A friend's 1-on-1 challenge or holiday card |
| `botscantboop.com/g/:id` | Group Chat Roll-Call (up to 25 people, live SSE) |
| `botscantboop.com/how-it-works` | Illustrated behind-the-scenes explainer guide |
| `ismadeofmeat.com/` | Department of Ambient Meat public lookup, served locally at `/c` |
| `ismadeofmeat.com/:handle` or `:handle.ismadeofmeat.com` | Read-only Meat Certificate (with optional `rel="me"` link), served locally at `/c/:handle` |
| `:handle.ismadeofmeat.com/.well-known/atproto-did` | Optional Bluesky DID, independent of freshness |

1. Create a Cloudflare D1 database, replace the local database ID in [wrangler.jsonc](wrangler.jsonc) and apply the schema with `npx wrangler d1 migrations apply botscantboop --remote`.
2. Configure an invisible Turnstile widget for the game domain. Set the Worker variable `TURNSTILE_SITE_KEY` and store `TURNSTILE_SECRET` as a Worker secret. Keep secrets out of Git.
3. Configure HTTPS and Worker routes for the game domain, trophy domain and wildcard trophy subdomains. To use different domains, update the host checks and links in [the client](src/game.ts), [Worker](worker/index.ts) and [page metadata](index.html).
4. Build the app, deploy the Worker with its static assets and verify a complete boop and reply on the configured domains.

## Credits

The domain name was inspired by Terry Bisson’s 1991 story [They’re Made Out of Meat](https://www.terrybisson.com/theyre-made-out-of-meat-2/). The characters, dialogue and illustrations are original. Lilita One, Fredoka, DM Sans, Space Mono, Fraunces and Caveat are bundled through Fontsource.

[MIT License](LICENSE) · Naval Tharun
