# Christmas & New Year 2027 Viral Growth Playbook

**Project:** `botscantboop.com` × `ismadeofmeat.com`  
**Window:** Dec 19, 2026 – Jan 5, 2027

> [!IMPORTANT]
> **Why late December is a rare launch window:** Late December combines two forces that almost never overlap — **peak "Holiday AI Slop" fatigue** (inboxes, LinkedIn, and family chats flooded with ChatGPT greetings and uncanny AI holiday cards) and the **year's biggest boredom/couch-scrolling lull** (Dec 21–Jan 2), when tech workers are half-checked-out and families are glued to WhatsApp/iMessage group chats.

---

## 1. Research Takeaways: Why Indie Web Toys Actually Go Viral

Studying breakout browser toys (*Neal.fun*'s **I'm Not a Robot** & **Infinite Craft**, **Human or Not**, and interactive holiday cards) surfaces five concrete mechanics that drive organic exponential sharing:

| Viral Mechanic | Why It Works | How `Bots Can't Boop` Wins |
| --- | --- | --- |
| **Zero-barrier 3-second payoff** | No app download, no signup, instant laugh in mobile webviews. | 1 tap → sound/haptic/confetti → specimen stamp. |
| **Cultural enemy + inside joke** | *I'm Not a Robot* weaponized hated CAPTCHAs. In Dec 2026, the universal annoyance is **AI-generated holiday greetings & LinkedIn slop**. | Position as **"The Certified Non-AI Holiday Card"** — *"I didn't use ChatGPT for this Merry Christmas, I physically booped Santa's nose."* |
| **Limited-time status / FOMO** | *Infinite Craft*'s "First Discovery" and *Spotify Wrapped*'s year stamp create urgency to claim and screenshot *now*. | Limited-edition **`HOLIDAY '26`** / **`CLASS OF 2027`** seal on Meat Certificates & PNG cards claimed/refreshed during the holiday window. |
| **Multiplayer group-chat $K$-factor** | 1-on-1 links cap each share at 1 reply ($K \le 1$). Group chat roll-calls let 8–25 people compete on one link, multiplying outbound shares ($K > 1$). | **Holiday Group Roll-Call (`/g/:id`)** alongside 1-on-1 `/b/:id` duels so one link works in family WhatsApp, Slack `#random`, and Discord. |
| **Native visual unfurling + image export** | WhatsApp, iMessage, Bluesky, X, and Reddit reward bold 1200×630 cards and 5-second video loops over bare URLs. | Dynamic 1200×630 PNGs rendered on the Worker (~9ms) + one-tap Save PNG & WhatsApp/Bluesky/X share buttons. |

---

## 2. The Holiday Viral Loop Architecture

```mermaid
flowchart LR
    A["1. Player lands on cozy Winter Stage"] --> B["2. Taps Santa / Festive Cat / Jingle Bell (2s)"]
    B --> C["3. Wins Specimen # + Holiday 2027 Seal"]
    C --> D["4a. 1-on-1 Certified Human Holiday Card (/b/:id)"]
    C --> E["4b. Group Chat Roll-Call (/g/:id)"]
    C --> F["4c. 2027 Meat Certificate + Bluesky Handle"]
    D --> G["Friend opens rich PNG preview in WhatsApp/iMessage"]
    E --> H["5-25 family/coworkers race for fastest reflex"]
    F --> I["Posted in OOO email, Slack status, X/Bluesky bio"]
    G --> J["Live SSE Mutual Holiday Boop + Confetti"]
    H --> J
    J --> K["Recipients create their own links & certificates"]
    K --> A
```

---

## 3. Built-In Holiday Product Hooks

### Hook A: Certified Human Christmas & New Year Cards (`/b/:id`)
Challenge links accept an optional seasonal greeting (`"Merry Christmas — 100% human, zero AI slop!"`, `"Happy 2027 — still made of meat!"`, `"Out of Office. Gone booping."`, or a custom wish) rendered both on the interactive landing screen and inside the dynamic 1200×630 OpenGraph PNG preview card so links unfurl as personal holiday cards in WhatsApp and iMessage.

### Hook B: Holiday Group Chat Roll-Call (`/g/:id`)
A single shareable link for family WhatsApp groups, friend iMessage threads, Discord servers, and work Slack `#random` channels:
- Up to **25 participants** can boop the same link over 7 days.
- **Live SSE Podium Leaderboard** ranks verified humans by appendage reflex time and collects cheeky **Bot Confessions** from anyone who taps `I'm a bot, honestly`.
- **Dynamic Group OG PNG (`/api/og/group/:id.png`)** shows live human count, bot count, and the top-3 podium right inside chat link previews.

### Hook C: Cozy Winter Vacation Mode + Playable Santa Booper
Automatically active from **Dec 19 – Jan 5** and toggleable anytime with the header `❄️` button:
- Falling snow particles on the [Sky.tsx](../src/Sky.tsx) canvas, with New Year fireworks during Dec 27 – Jan 7.
- Playable **Santa** 5th toy (`Ho-ho-boop Santa's nose!`) with sleigh-bell WebAudio chime, festive Santa hat on the cat, holly accent on the brass bell, and cozy holiday probe banter.
- Limited-edition **`CLASS OF 2027`** / **`HOLIDAY '26`** stamp on certificates and downloadable PNG cards.

---

## 4. Platform-by-Platform Distribution Playbook

### A. Hacker News (`Show HN`)
- **Best Window:** **Mon Dec 21 or Tue Dec 22, 7:30–8:30 AM EST** (last two pre-holiday workdays; avoid Dec 24–25).
- **Title Style (humble, literal, anti-hype):**
  - `Show HN: Bots Can't Boop – Tap Santa's nose with a passkey to send a verified human holiday card`
- **Maker Comment Checklist (within 2 min):**
  1. Honest framing (*"Records a live WebAuthn passkey check — not identity or authorship — built as a playful antidote to AI-slop holiday greetings"*).
  2. Technical details: zero-dependency 1200×630 TrueType PNG OG renderer (~9ms warm on Cloudflare Workers), D1 SQLite, SSE with cross-isolate D1 fallback, 1-to-1 `rel="me"`, and Bluesky `atproto-did` Soft Grace Rule.
  3. Open-source MIT GitHub link + `/how-it-works` illustrated explainer link.

### B. Bluesky
- Post a **6-second screen recording** showing: boop Santa → probes freak out → claim `@yourname.ismadeofmeat.com`.
- Drop a live `/g/:id` **Group Roll-Call** link in the thread reply so followers race for the fastest reflex.

### C. WhatsApp & iMessage Group Chats (Dec 23–25 & Dec 31)
- Seed 5–8 family, college, and friend chats with a `/g/:id` Group Roll-Call link: *"Before 2027 starts, checking which of you have been replaced by bots. Tap Santa's nose:"*
- Verify live `1200×630` PNG unfurling in WhatsApp and iMessage before public posts.

### D. Reddit (`r/InternetIsBeautiful`, `r/SideProject`, `r/WebGames`)
- **Best Window:** **Sun Dec 27 – Tue Dec 29, 9:00 AM EST** (peak post-Christmas couch-scrolling lull).
- Post a **5–8 second silent autoplaying loop** showing the boop squash, scan beam, confetti stamp, and live Mutual Boop flip.

### E. Short-Form Video (TikTok / Reels / YouTube Shorts / X)
- **12-second repeatable clip:**
  - *0–2s:* `"Checking if my family group chat is actually AI before 2027"`
  - *2–6s:* Finger taps Santa/Cat on phone → FaceID flashes → confetti stamp + probes shouting `"A MEATBAG?!"`
  - *6–10s:* Drops link in WhatsApp → live scoreboard flips to *"You beat Mom by 0.21s!"*
  - *10–12s:* Shows the saved `PRIME CUT · 2027` Meat Certificate PNG.

---

## 5. Day-by-Day Launch Calendar (Dec 19 – Jan 5)

| Dates | Phase | Primary Action | Target Channel |
| --- | --- | --- | --- |
| **Dec 19–20 (Sat–Sun)** | **Deploy & Smoke-Test** | Deploy to Cloudflare Workers + D1 + Turnstile; test iOS/Android FaceID, Santa booper, Group Roll-Call SSE, and WhatsApp/iMessage PNG unfurling with 5–10 friends. | Private beta |
| **Dec 21–22 (Mon–Tue)** | **Pre-Vacation Tech Wave** | Post **Show HN** (8 AM EST) + **Bluesky** 6s video + **X** thread featuring `"Out of Office — Gone Booping"` certificates. | HN, Bluesky, X, work Slacks |
| **Dec 23–25 (Wed–Fri)** | **Holiday Card Wave** | Share 1-on-1 Certified Human Christmas Cards (`/b/:id`) and family Group Roll-Calls (`/g/:id`). | WhatsApp, iMessage, Discord |
| **Dec 27–30 (Sun–Wed)** | **Holiday Lull Wave** | Post looping video demo to `r/InternetIsBeautiful`, `r/SideProject`, `r/WebGames`, plus 12s Reels/Shorts/TikTok clips. | Reddit, TikTok, Reels, Shorts |
| **Dec 31 – Jan 2 (Thu–Sat)** | **New Year 2027 Wave** | Auto-switch to NYE fireworks + **`CLASS OF 2027`** badge; Dec 21–24 players naturally turn `Questionable` and return to re-boop into 2027. | NYE chats, Bluesky, X |
| **Jan 4–5 (Mon–Tue)** | **Back-to-Work Wave** | *"First Monday of 2027 — roll-call your team Slack to see who's back and who's a bot."* | Slack `#random`, LinkedIn, Discord |
