# Bots Can't Boop

**I booped. Your turn.** Tap the cat and confirm with your passkey. Race a friend or ping an AI chatbot for fun. You can even claim a very official Meat Certificate. It goes stale. You’ve been warned.

![Bots Can't Boop game showing a wide-eyed cat and two hovering probes against a violet sunset, with four toys to choose from](docs/game.png)

## Play a round

1. Pick the cat nose, brass bell, arcade button or deli stamp — or flip on Winter mode (`❄️`) for the seasonal **Santa** booper. Each has its own sound and reaction.
2. Tap the toy once and confirm with your passkey. Your device may ask for Touch ID, Face ID or a PIN — the passkey is only a confirmation tap (no account, password, email or biometrics are stored). On a keyboard, pick a toy with a number key and press Space once.
3. Your score is the time from tap to confirmation. Shorter wins. Try to beat your best time or collect every toy.
4. To share a live score, choose **Challenge a friend**, **Send a greeting card**, or **Start a group race**. Saving a boop with a passkey gives you 30 minutes to create links. Each one-on-one link accepts a single boop or bot note and shows a VS challenge card with your target time. Group races accept up to 25 players and bots. Both last seven days, and you can track all active challenges, replies, group races and your W/L record in **My Challenges** — no need to keep the tab open.
5. Claim your public Meat Certificate or refresh it with the same passkey. If you’ve played on another device, choose **Use an existing passkey** before creating a new one.

## Ping an AI chatbot

After a round, choose **Ping an AI chatbot**, pick **Excuse**, **Roast** or **Poem**, then choose **Copy message** and paste it into ChatGPT or another chatbot. The message includes the toy, your time and a challenge link. Switching messages keeps the same link. Even a chatbot that can’t browse can play along. The game doesn’t contact a chatbot service.

To use an existing challenge, choose **Ping an AI chatbot with this link** on its share page. The message asks it to check with you before posting a bot note. Anyone with the link can see the note and it uses the one reply. Keep personal greetings on separate links.

<img src="docs/ping.png" width="300" alt="Choose a robot excuse, roast or poem and copy your score into an AI chat">

## Certificate freshness

| Time since your last saved boop | What the inspector says |
| --- | --- |
| Under 24 hours | Prime Cut |
| 1 to 7 days | Pantry Temp |
| 7 to 30 days | Questionable |
| 30 days or more | Check the Date |

## Send a greeting card

Boop a toy and choose **Send a greeting card**. Pick Hello, Birthday, Love or Holiday, address it and write up to 160 characters. **Seal & copy link** gives you a link to send in your favorite chat app. Each card accepts one reply. Use **Write a new card** for a different friend.

![Illustrated greeting card with live preview and four stationery options](docs/greeting.png)

The link preview shows the sender and keeps the message a surprise. Anyone who has the link can open the envelope and save a 1600 × 2000 PNG without a passkey. The seven-day limit applies to the link. The downloaded image is yours to keep. Choose **Boop back** to play, then **Reopen card** to read the note again.

## Department of Ambient Meat

Visit [the public registry](https://ismadeofmeat.com/) or open [the local registry](http://localhost:5173/c) during development. Look up a handle, choose an illustrated edition and copy its link or save the PNG. To refresh your own record, follow the owner link in the footer and save a new round with the same passkey.

The artwork is cosmetic. Changing it keeps your serial number, freshness and times intact. Prime Cut, Deep Thinker, Lightning Reflexes, Suspiciously Human and Certified Couch Potato are always available. The Holiday edition appears when the record was created or last refreshed between December 19 and January 5 UTC. Shared links carry the edition in the URL, and the game remembers your choice locally.

| Arcade results | Public certificate |
| --- | --- |
| [![A sample victory screen with the timed boop, toy collection and challenge buttons](docs/victory.png)](docs/victory.png) | [![A sample public record with all six illustrated editions](docs/department.png)](docs/department.png) |

## Run locally

Use Node.js 22.19+ and npm. Local play needs no Cloudflare account or API keys.

```sh
git clone https://github.com/naval777/botscantboop.git
cd botscantboop
npm ci
npm run dev
```

Open the URL Vite prints, usually [localhost:5173](http://localhost:5173). The Worker initializes a local D1 database on the first request. The demo skips passkeys, shows a sample time of 1500 ms, starts with a sample count of 14,892 and treats each browser profile as a player.

**Try both sides of a challenge** by copying a link after your first boop and opening it in a private window. Leave the original tab open to see the reply. If you open your own link in the same profile, you'll see the waiting screen.

## How it works

The React and TypeScript client draws a high-density canvas landscape behind animated SVG characters. Web Audio synthesizes the sounds. The game respects reduced motion and remembers your mute setting. You can also read the illustrated interactive explainer right inside the app at `/how-it-works`.

### 1. The 4-step WebAuthn passkey ceremony

Each tap starts the clock and requests a passkey. The timer stops when the browser returns the credential. Setup and fetching the challenge count toward your time. Sending the result to the server does not. Only a successful server check earns a score.

1. **One-time challenge.** The Worker issues a random WebAuthn challenge via `/api/options`. It expires in three minutes and is consumed once.
2. **User verification.** The browser asks the player to create or use a passkey to confirm the tap. Verification can use a biometric or PIN. No account, password, email, or biometric ever leaves your device.
3. **Server check.** The Worker verifies registration or authentication with user verification required, stores only an anonymous public key ID to verify future taps, and updates the saved boop count.
4. **Session and recovery.** A successful check gives a 30-minute session for sharing and editing. On a new device, **Use an existing passkey** can restore an existing certificate when the credential is available.

### 2. Greeting cards, Santa booper & Group races

- **Seasonal Winter mode:** Automatically activates from **December 19 through January 5** (with a New Year phase starting December 27) and can be toggled anytime via the `❄️` button. Winter mode adds gentle snow to the sky, unlocks the **Santa** booper (`Tap Santa's nose to start`), and lets everyone who played during the holidays keep their collectible `CLASS OF 2027` / `HOLIDAY` badge even after the site returns to its timeless twilight vibe in January.
- **Greeting cards (`/b/:id`)** use the same seven-day links and live replies as quick challenges. Winter mode selects the holiday design by default.
- **25-person Group races (`/g/:id`):** After booping, spin up a race link for your family chat, Discord or team channel. Up to 25 people can tap in with their own passkey boop (or drop an honest bot note) and watch the live scoreboard fill up in real time.

### 3. Anti-abuse & anti-bio-reuse defenses

- **Turnstile + pre-registration mint caps:** New passkey registrations require an invisible Cloudflare Turnstile verification (see Cloudflare’s [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/)) and are gated by a `3/day/IP` pre-registration cap (checked before minting and consumed on verification) alongside a `45/hour/IP` challenge-options limit, plus daily caps on creating duels, claiming handles and leaving bot notes.
- **Visible freshness decay:** Certificates automatically age across four grades (`Prime Cut` → `Pantry Temp` → `Questionable` → `Check the Date`) over 30 days, so abandoned or resold accounts visibly lose their sheen unless the owner returns to boop again.
- **Bluesky Soft Grace Rule:** Binding your Bluesky DID publishes it at `:handle.ismadeofmeat.com/.well-known/atproto-did`. Going stale never disables or breaks your verified Bluesky handle.
- **1-to-1 `rel="me"` profile binding:** Optionally link **one** external `https://` profile URL (Gravatar, Mastodon, X, GitHub or personal site) to your Meat Certificate. The Worker injects `<link rel="me" ...>` into the public certificate page so visitors can see which profile was listed. The link is self-reported.

### 4. Real-time SSE, zero-dependency OG cards & Cron cleanup

- **Live Server-Sent Events & My Challenges tracker:** Waiting duel senders (`/api/duel/:id/stream`) and Group races (`/api/group/:id/stream`) receive instant updates via in-isolate push plus D1 cross-edge polling, with automatic polling fallback, expiry handling and background reply notifications. **My Challenges** tracks active sent/received duels, W/L record, bot notes and group races for 7 days (synced across devices via your passkey session, with quick link copy, 1-click rematches and cancel for unanswered links).
- **Zero-dependency `1200×630` PNG OpenGraph cards:** Dynamic social preview cards (`/api/og/duel/:id.png`, `/api/og/cert/:handle.png` and group race cards) are rasterized directly inside the Cloudflare Worker in ~9ms warm from embedded TrueType font outlines and pure TypeScript vector paths — no headless browser, WASM canvas or external rendering API required. Greeting cards have a separate full-resolution PNG rendered locally from the preview.
- **Hourly D1 cleanup:** A Cloudflare Cron Trigger (`0 * * * *`) — backed by opportunistic cleanup during traffic — purges expired challenges, sessions, duels, group races and rate-limit buckets.

### What a boop means

A saved boop records that the server accepted a passkey response for a challenge. The certificate shows the most recent time. This does not establish identity, hardware provenance, profile ownership, who wrote a message, or whether automation was involved. Scores come from the browser and are just for fun.

Challenge links and group races reveal optional names, greetings, times and replies to anyone with the link. Meat Certificates are public. Choose a handle you're comfortable sharing.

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
| `botscantboop.com/b/:id` | A friend's 1-on-1 challenge or greeting card |
| `botscantboop.com/g/:id` | Group race (up to 25 people, live SSE) |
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
