# Indie Toy & Prototype Plan: `botscantboop.com` × `ismadeofmeat.com`

## 1. Competitive Post-Mortem: Why Toys Win and "Verification Tools" Die

Reviewing prior launches makes the positioning crystal clear:
- **`Humanpass` (2026 — 2 pts on HN):** Same underlying passkey idea, pitched as a utility proof link. Cold technology without a joke or solo fun gets ignored.
- **`r-u-human.com` (2024 — 178 pts, 180+ comments, now dead):** Commenters pinpointed the fatal social flaw: receiving an unprompted *"click my link and pass a test for me"* from a stranger looks phishy and **feels insulting**.
- **`Captchainbox` (2026 — 6 pts, then 44 pts):** Email challenge-response has failed repeatedly for 20+ years (TMDA, Boxbe, Mailinblack). **Email gating is permanently cut from this project.**
- **What actually reached millions:** Neal Agarwal's ***I'm Not a Robot*** (2.5M+ players) and ***Human or Not?*** (2M+ players). People share **games, absurd certificates, and reciprocal dares**, not security utilities.

### Three Design Rules From That Lesson
1. **Pitch a Toy, Never a Security Product:** The passkey and `MIT` license are just invisible plumbing. The hook is **booping a silly button**, getting an official-looking **staling Meat Certificate**, and sending a friend (or stranger) **"I booped. Your turn."**
2. **Fun Completely Alone in 4 Seconds:** 99% of visitors clicking from HN, X, or Bluesky aren't actively interrogating a suspicious DM right that second. The homepage itself must deliver an immediate tactile payoff with zero setup.
3. **The Sender Always Boops First:** You cannot generate a challenge link without booping first yourself. Opening with **"Naval booped 18 seconds ago. Your turn."** flips an arrogant accusation into reciprocity and curiosity.

---

## 2. The Core Toy Flow (One Single Boop Powers Everything)

### Act 1: The Solo Homepage (`botscantboop.com`)
No signup wall, no dashboard, no explanation paragraphs. Center screen:
- A tactile switcher (**Cat Nose** 🐱 · **Brass Doorbell** 🔔 · **Big Red Arcade Button** 🔴 · **Deli Stamp** 🥩) + live global ticker (`14,892 boops logged`).
- Visitor clicks the cat nose -> WebAudio *"mrrp!"* + haptic tap -> OS passkey TouchID/FaceID sheet pops -> resolved in ~1 second.
- **Immediate solo reward:** Two floating alien probes recoil in comic shock as a galactic specimen stamp slams onto the screen:
  > **🛸 SPECIMEN #14,893: CONFIRMED MEATBAG**  
  > *Appendage reflex: `1.12s` · Composition: mostly water, highly perishable*

### Act 2: Two Zero-Friction Buttons Unlocked by That Same Boop
Because the visitor **just** authenticated a passkey on `botscantboop.com`, we hold a fresh verified session in memory—so neither action below requires a second biometric prompt:

1. **`Send "I Booped, Your Turn"` (1 tap -> copies `botscantboop.com/b/8f3k9a`):**
   - Optionally type your first name (*"Naval"*, or leave anonymous *"Someone"*).
   - Paste into WhatsApp, Hinge, LinkedIn, Slack, Discord, or iMessage.
   - When the other person opens `/b/8f3k9a`, they see:
     ```text
     ┌───────────────────────────────────────────────────────┐
     │  Naval booped the cat nose 22 seconds ago (1.12s).    │
     │  Your turn.                                           │
     │                                                       │
     │             ┌───────────────────────────┐             │
     │             │     🐱  BOOP BACK         │             │
     │             └───────────────────────────┘             │
     │                                                       │
     │  Uses your device's built-in passkey tap.             │
     │  No account, no biometrics shared.                    │
     └───────────────────────────────────────────────────────┘
     ```
   - When they boop back, **both** screens flip live to:
     > **`Mutual Boop ✓ · Naval (1.12s) 🤝 You (0.98s)`**  
     > *Two people checked in on real devices.*  
     > **`[ Get your own Meat Certificate → ]`**

2. **`Claim Your Meat Certificate` (type handle -> Enter -> `ismadeofmeat.com/naval`):**
   - Instant public trophy page at **`ismadeofmeat.com/naval`** AND **`naval.ismadeofmeat.com`**:
     ```text
     ┌───────────────────────────────────────────────────────┐
     │  🥩  DEPARTMENT OF AMBIENT MEAT                       │
     │                                                       │
     │  Naval is made of meat.                               │
     │  Last checked in: just now                            │
     │  Freshness: PRIME CUT                                 │
     │                                                       │
     │  [ Boop With Naval → ]      ismadeofmeat.com/naval    │
     └───────────────────────────────────────────────────────┘
     ```
   - **100% Original Deli Freshness Decay** *(zero copyrighted sci-fi quotes or personas)*:
     - `< 24h`: **Prime Cut** (Crisp butcher cream & green ink)
     - `1 – 7d`: **Pantry Temp** (Warm amber stamp)
     - `7 – 30d`: **Freshness: Questionable** (*"Sniff test advised"*)
     - `30d+`: **Check the Date** (*"Unrefrigerated since `<Month>` — poke Naval to re-boop"*)
   - **1-Click Bluesky Handle (`@naval.ismadeofmeat.com`):**
     - Paste your Bluesky `did:plc:...` -> `https://naval.ismadeofmeat.com/.well-known/atproto-did` goes live immediately.
     - **Soft Grace Rule:** Missing a monthly boop only turns your web certificate *"Questionable"*—it **never** disables `atproto-did` or breaks your Bluesky handle into `"Invalid handle"`.

---

## 3. Worldbuilding & Animation Storyboard: The Baffled Alien Probes

To give the toy instant personality (like a `Neal.fun` interactive comic) with zero video bloat, two minimalist floating SVG/CRT energy probes (**Probe-1** and **Probe-2**) narrate the inspection—assuming 99% of Earth's 2026 internet is silicon scripts emailing silicon scripts, and reacting in comic disbelief whenever a live **"meatbag"** touches the glass.

### 3.1. Copyright Boundary & Respectful Tribute
- **What we NEVER do:** Never quote, paraphrase beat-for-beat, abridge, or retell Terry Bisson's copyrighted 1991 short story (an unauthorized condensed retelling is a derivative work owned by Bisson's estate).
- **What IS 100% clean & funnier for 2026:** Copyright does not restrict the general sci-fi trope of machine/energy aliens baffled by biological humans or the sci-fi slang **"meatbag"**. Write **100% original 2026 dialogue** specifically about cloud data centers, shell scripts, and touchscreen appendages, plus a respectful 1-line footer link out to Terry Bisson's official site (`https://www.terrybisson.com/theyre-made-out-of-meat-2/` — *"Domain inspired by Terry Bisson's 1991 classic — read the original on his site ↗"*).

### 3.2. Four Lightweight Animations (Pure Inline SVG + CSS Spring Keyframes + WebAudio)
1. **Idle Homepage State (Cursor-Tracking Alien Probes):**
   - Two glowing geometric/CRT probes hover above the Boop Button; their pupils smoothly track `mousemove` / `touchmove` toward the sensor while cycling dry 1-line observations:
     - *"96% of local planet traffic is scripts emailing scripts..."*
     - *"Wait. Erratic pointer trajectory detected. Possibly cellular?"*
     - *"Place appendage on glass sensor if pressurized with blood."*
2. **The Boop Slam (1.5-Second Payoff):**
   - Pressing the Cat Nose / Brass Doorbell / Big Red Button triggers CSS spring squash-and-stretch + synthesized WebAudio chirp + `navigator.vibrate(25)` -> OS passkey prompt opens.
   - On resolve: a `0.3s` green scan beam sweeps the card, the two probes **jump back in comic alarm**, and a heavy **Specimen / Deli Stamp** slams down with a 4px CSS screen-shake:
     > **PROBE 1:** *"Hold on. That packet didn't come from a Virginia data center."*  
     > **PROBE 2:** *"Ugh. Something warm and damp physically mashed the glass."*  
     > **PROBE 1:** *"A meatbag?! Loose on the open internet?! Stamp its tag before it spoils!"*
3. **"I Booped, Your Turn" (`/b/:id`) & Mutual Freakout:**
   - Before boop-back: Probe holds a glowing clipboard (*"Specimen **Naval** mashed the sensor 18s ago (`1.12s` nerve reflex). They claim another meatbag lives at this link. Doubtful. Press sensor to confirm."*).
   - On boop-back: Both probes spin/bounce in disbelief: ***"TWO OF THEM?! COMMUNICATING DIRECTLY?!"*** -> `Mutual Meatbag Handshake ✓ · Naval (1.12s) 🤝 You (0.98s)`.
   - *(Bonus: clicking the tiny `🚪 I'm a bot, honestly` side door makes both probes sigh in relief: "Ah, clean dry silicon. Right this way to the Bot Slot.")*
4. **Freshness-Decaying Specimen Certificate (`ismadeofmeat.com/:handle`):**
   - **Prime Cut (`< 24h`):** Crisp glowing inspection seal (*"Actively metabolizing — checked in 4m ago"*).
   - **Pantry Temp (`1 – 7d`):** Warm amber pulse (*"Still probably cellular"*).
   - **Freshness: Questionable (`7 – 30d`):** Tilted caution stamp + subtle CSS wobble (*"Unconfirmed for 18 days — may have been replaced by a shell script"*).
   - **Check the Date (`30d+`):** Dusty CRT static flicker (*"Specimen dormant since `<Month>` — poke Naval to re-boop"*).
   - Respects `prefers-reduced-motion: reduce` automatically for accessibility.

---

## 4. Technical & Copy Guardrails (Kept Tight)

1. **Domain Split (`Action` vs `Trophy`):**
   - `botscantboop.com` (`rpId = "botscantboop.com"`) hosts **all** `navigator.credentials.*` calls.
   - `ismadeofmeat.com` and `*.ismadeofmeat.com` are read-only trophy pages + `/.well-known/atproto-did`. Every `[Boop]` CTA on `ismadeofmeat.com` links straight to `https://botscantboop.com/...` (no WebAuthn Related Origin Requests needed).
2. **Synced-Passkey Friendly `WebAuthn` (`attestation: "none"` + `UV=1`):**
   - Request `attestation: "none"` and `authenticatorSelection: { userVerification: "required" }` so iCloud Keychain, Google Password Manager, Windows Hello, 1Password, and Bitwarden all work in ~1 second without Chrome's hardware-identification warning dialog.
   - Protect initial passkey registration (`POST /api/passkey/register`) with **invisible Cloudflare Turnstile** (Private Access Tokens, zero traffic-light puzzles) + IP minting rate limit (`3/day/IP`), and cap new outbound boop links at `15/day` per `credential_id`.
   - Store a local credential hint (`localStorage`) so returning visitors call `navigator.credentials.get()` and only ever hold **one** passkey entry in their keychain.
3. **Plain, Honest Copy (Zero Overclaiming):**
   - Say `"Naval booped 22s ago"`, `"Someone booped back"`, `"Checked in this week"`.
   - Include one dry footnote: *"Shows someone unlocked a passkey on a device just now—not who they are or who wrote their messages."*
   - No trust scores, no public histories of who booped whom, no `"100%"` or hardware-make claims.
4. **Hardcoded `RESERVED_HANDLES` Denylist Before Launch:**
   - Block all TLS Certificate Authority DV & RFC 2142 names (`admin`, `administrator`, `postmaster`, `hostmaster`, `webmaster`, `abuse`, `security`, `noc`, `ssl`, `ssladmin`, `certmaster`, `root`), infra hosts (`www`, `api`, `app`, `mail`, `smtp`, `imap`, `pop`, `mx`, `ns1`, `ns2`, `dns`, `cdn`, `static`, `assets`, `status`, `mta-sts`, `_dmarc`), and app routes (`b`, `c`, `g`, `p`, `s`, `claim`, `settings`, `auth`, `login`, `support`, `help`, `legal`, `privacy`, `terms`, `well-known`).

---

## 5. Later Fun Packs (Only If v1 Takes Off)

- **Double Boop Live Sync (`/double/<id>`):** Both people must boop within 3.0 seconds of each other simultaneously.
- **Group Chat Boop Roll-Call:** Drop one link in a WhatsApp/Discord group chat (`"5 people booped · Fastest: Priya 0.89s"`).
- **Expiring Classifieds / OLX Boop-Back Links & Boop for GitHub (First-Time PR Check).**
- *(Permanently excluded: Email inbox gates / auto-replies, humanity scores.)*

---

## 6. Complete v1 Prototype Schema (3 SQLite Tables + 1 Global Counter)

```sql
CREATE TABLE passkeys (
  credential_id TEXT PRIMARY KEY,
  public_key BLOB NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE boop_duels (
  id TEXT PRIMARY KEY,                      -- /b/<id> ("Naval booped. Your turn.")
  sender_credential_id TEXT NOT NULL,       -- proves sender actually booped first!
  sender_name TEXT NOT NULL DEFAULT 'Someone',
  sender_handle TEXT,                       -- links to sender's Meat Certificate if claimed
  button_style TEXT NOT NULL DEFAULT 'cat', -- 'cat' | 'doorbell' | 'redbutton' | 'stamp'
  sender_reflex_ms INTEGER NOT NULL,
  sender_booped_at INTEGER NOT NULL,
  reply_reflex_ms INTEGER,
  reply_booped_at INTEGER,                  -- NULL until recipient boops back
  honest_bot_note TEXT,                     -- optional 280-char "I'm a bot, honestly" slot
  expires_at INTEGER NOT NULL
);

CREATE TABLE handles (
  handle TEXT PRIMARY KEY,                  -- lowercase [a-z0-9-], checked against RESERVED_HANDLES
  owner_credential_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  button_style TEXT NOT NULL DEFAULT 'cat',
  bsky_did TEXT,                            -- serves /.well-known/atproto-did (never auto-bricked)
  total_boops INTEGER NOT NULL DEFAULT 1,
  best_reflex_ms INTEGER,
  last_boop_at INTEGER NOT NULL,            -- drives Prime Cut / Pantry Temp / Questionable / Check the Date
  created_at INTEGER NOT NULL
);

CREATE TABLE global_stats (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total_boops INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO global_stats (id, total_boops) VALUES (1, 0);
```

---

## 7. Prototype Build Order (~5–6 Hours End-to-End)

1. **Scaffold Cloudflare Worker (`Hono` + TypeScript + D1 + KV) in the project root:**
   - Dual-host routing (`botscantboop.com` vs `ismadeofmeat.com` / `*.ismadeofmeat.com`) + `RESERVED_HANDLES`.
2. **Solo Homepage Toy & Alien Probe Animations (`GET /` on `botscantboop.com`):**
   - Cursor-tracking SVG alien probes + original 2026 meatbag dialogue + Cat Nose / Doorbell / Red Button / Deli Stamp SVG + WebAudio synth sounds + scan-beam/stamp-slam animation + `WebAuthn` register-once / boop-forever + reflex stopwatch + global boop ticker.
3. **"I Booped, Your Turn" Reciprocal Duel (`POST /api/duel`, `GET /b/:id`, `POST /api/duel/:id/boop`, SSE `/api/duel/:id/stream`):**
   - Live screen update + *"TWO OF THEM?!"* dual-probe animation when the second person boops back (`Naval (1.12s) 🤝 You (0.98s)`).
4. **Staling Meat Certificate & Bluesky `/.well-known/atproto-did` (`ismadeofmeat.com/:handle` & `<handle>.ismadeofmeat.com`):**
   - 1-input claim right after booping, 4-stage animated freshness decay UI, `terrybisson.com` tribute link-out, dynamic OpenGraph social image, and Bluesky `DID` paste box.
