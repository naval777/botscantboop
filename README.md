# Bots Can't Boop

**I booped. Your turn.** Tap a cat’s nose, surprise two alien probes and collect a very official Meat Certificate. It goes stale. You’ve been warned.

![Bots Can't Boop game showing a wide-eyed cat and two hovering probes against a violet sunset, with four toys to choose from](docs/game.png)

## Play a round

1. Pick the cat nose, brass bell, arcade button or deli stamp. Each has its own sound and reaction.
2. Tap the big toy. The probes time your first tap, scan for meat and stamp your specimen number.
3. Send a friend a seven-day challenge link. You'll both see your reflex times when they boop back. Honest robots can leave a note instead.
4. Claim a public handle with the same boop. Come back to refresh your certificate before it gets too ripe.

| Time since your last boop | What the inspector says |
| --- | --- |
| Under 24 hours | Prime Cut |
| 1 to 7 days | Pantry Temp |
| 7 to 30 days | Questionable |
| 30 days or more | Check the Date |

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

The React and TypeScript client draws a high-density canvas landscape behind animated SVG characters. Web Audio synthesizes the sounds. The game respects reduced motion and remembers your mute setting.

In passkey mode, a Cloudflare Worker runs the Hono API and verifies a one-time WebAuthn challenge. Your device handles the PIN or biometric check. The server stores the credential ID, public key and counter in D1. A successful boop opens a 30-minute session for challenges and certificate actions. The sender checks for a reply every two seconds.

**What a boop means** is limited. It records a passkey check. It cannot identify the person at the screen or tell you who wrote a message. Reflex times come from the browser and are just for fun.

Challenge links reveal the optional name, timing and reply to anyone with the link. Certificates are public. Choose a handle you're comfortable sharing.

## Test and build

Install the Playwright browser once, then run the game tests in demo mode.

```sh
npx playwright install chromium
npm test -- game
npm run build
```

To exercise WebAuthn on localhost, add `PASSKEYS=true` to an untracked `.dev.vars` file and restart Vite. Run `npm test -- passkey` to test registration and reuse with Chromium’s virtual authenticator. Remove the setting and restart to return to demo mode.

Run `node tests/cards.mjs` with the game running at `http://localhost:5173` to rebuild the README screenshot, favicon and four social preview images.

## Hosting

The app uses one Worker and one D1 database across the game and trophy domains.

| Route | Purpose |
| --- | --- |
| `botscantboop.com` | Game, passkey ceremonies and write requests |
| `botscantboop.com/b/:id` | A friend's challenge |
| `ismadeofmeat.com/:handle` or `:handle.ismadeofmeat.com` | Read-only Meat Certificate, served locally at `/c/:handle` |
| `:handle.ismadeofmeat.com/.well-known/atproto-did` | Optional Bluesky DID, independent of freshness |

1. Create a Cloudflare D1 database and replace the local database ID in [wrangler.jsonc](wrangler.jsonc).
2. Configure an invisible Turnstile widget for the game domain. Set the Worker variable `TURNSTILE_SITE_KEY` and store `TURNSTILE_SECRET` as a Worker secret. Keep secrets out of Git.
3. Configure HTTPS and Worker routes for the game domain, trophy domain and wildcard trophy subdomains. To use different domains, update the host checks and links in [the client](src/game.ts), [Worker](worker/index.ts) and [page metadata](index.html).
4. Build the app, deploy the Worker with its static assets and verify a complete boop and reply on the configured domains.

## Credits

The domain name was inspired by Terry Bisson’s 1991 story [They’re Made Out of Meat](https://www.terrybisson.com/theyre-made-out-of-meat-2/). The characters, dialogue and illustrations are original. Lilita One, Fredoka and DM Sans are bundled through Fontsource.

[MIT License](LICENSE) · Naval Tharun
