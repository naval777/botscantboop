import { Scope } from './Scenes'
import { Icon, Sprite } from './Art'

export function Guide({
  demo,
  holiday,
  onBack,
}: {
  demo: boolean
  holiday: boolean
  onBack: () => void
}) {
  return (
    <article className="guide">
      <nav aria-label="Guide navigation">
        <button type="button" className="textLink" onClick={onBack}>
          ← Back to the game
        </button>
      </nav>

      <header className="panel inside guideHero">
        <Scope lab />
        <div className="eyebrow">Probe lab / Field notes</div>
        <h2>How does tapping a nose prove you're human?</h2>
        <p>
          The probes are easily impressed. A boop records a passkey check. It can’t prove who you
          are or who wrote a message. Here’s what the scanner actually sees.
        </p>
        {demo && <p className="previewNote">This local demo skips the passkey prompt.</p>}
      </header>

      <section className="panel inside" aria-labelledby="guide-steps-heading">
        <h2 id="guide-steps-heading">Four steps from tap to Meat Certificate</h2>
        <ol className="guideSteps">
          <li className="guideStep">
            <span className="guideNum" aria-hidden="true">
              1
            </span>
            <div className="mini">
              <Sprite kind={holiday ? 'santa' : 'cat'} />
            </div>
            <div>
              <h3>The alien probes deal a one-time ticket</h3>
              <p>
                When you tap, our Cloudflare Worker invents a random, single-use cryptographic
                challenge that self-destructs in 3 minutes — and gets atomically deleted the
                millisecond it’s used, so old boops can never be replayed.
              </p>
            </div>
          </li>

          <li className="guideStep">
            <span className="guideNum" aria-hidden="true">
              2
            </span>
            <div className="mini">
              <Sprite kind="bell" />
            </div>
            <div>
              <h3>Your device asks you to unlock it</h3>
              <p>
                Your browser asks your phone or computer’s built-in passkey vault (FaceID, TouchID,
                Windows Hello, Android fingerprint, or device PIN) to unlock a private key.{' '}
                <strong>Your fingerprint or face scan never leaves your device</strong> — the
                website never sees it.
              </p>
            </div>
          </li>

          <li className="guideStep">
            <span className="guideNum" aria-hidden="true">
              3
            </span>
            <div className="mini">
              <Sprite kind="arcade" />
            </div>
            <div>
              <h3>Your chip signs the receipt</h3>
              <p>
                Your device signs that exact one-time challenge with its private key and sends only
                the signature back. The Worker verifies it against your saved public key, updates
                the monotonic counter, and opens a 30-minute session.
              </p>
            </div>
          </li>

          <li className="guideStep">
            <span className="guideNum" aria-hidden="true">
              4
            </span>
            <div className="mini">
              <Sprite kind="stamp" />
            </div>
            <div>
              <h3>Freshness, duels, group roll-calls &amp; 1-to-1 links</h3>
              <p>
                That single boop lets you send a <strong>Certified Human Holiday Card</strong> (
                <code>/b/:id</code>), start a <strong>25-person Group Chat Roll-Call</strong> (
                <code>/g/:id</code>), or claim a public <strong>Meat Certificate</strong> (
                <code>ismadeofmeat.com/you</code>) that slowly spoils over 30 days unless you come
                back to boop again!
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="panel inside" aria-labelledby="guide-bots-heading">
        <h2 id="guide-bots-heading">Why can't an AI agent or bot farm just click the button?</h2>
        <div className="guideGrid">
          <div className="guideCard">
            <h3>A tap is only the beginning</h3>
            <p>
              The server checks a WebAuthn response with user verification required. Sending a click
              alone won’t complete the check.
            </p>
          </div>

          <div className="guideCard">
            <h3>Turnstile + mint caps</h3>
            <p>Cloudflare Turnstile and registration limits make bulk sign-ups more difficult.</p>
          </div>

          <div className="guideCard">
            <h3>1-to-1 anti-bio-reuse</h3>
            <p>
              A certificate can point to one Bluesky DID and one public profile. Check where it
              links before trusting a copy in someone’s bio.
            </p>
          </div>

          <div className="guideCard">
            <h3>Staling freshness</h3>
            <p>
              Certificates decay from <strong>Prime Cut</strong> → <strong>Pantry Temp</strong> →{' '}
              <strong>Questionable</strong> → <strong>Check the Date</strong>, so abandoned or
              bought accounts visibly go stale.
            </p>
          </div>
        </div>
      </section>

      <section className="panel inside" aria-labelledby="guide-limits-heading">
        <h2 id="guide-limits-heading">Honest limits — what a boop proves (and doesn't)</h2>
        <div className="guideCompare">
          <div className="guideCard guideGood">
            <h3>What it proves ✓</h3>
            <ul>
              <li>The server accepted a passkey response for the challenge.</li>
              <li>The certificate records when the last successful boop occurred.</li>
            </ul>
          </div>

          <div className="guideCard guideLimit">
            <h3>What it doesn't prove ✕</h3>
            <ul>
              <li>
                Legal identity — a real human behind a passkey could still be a stranger or a
                scammer.
              </li>
              <li>Whether a profile belongs to the booper or whether automation was involved.</li>
              <li>Who typed a text message before or after booping.</li>
              <li>
                Official reflex speed — the millisecond timer comes from the browser and is just for
                fun.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="panel inside" aria-labelledby="guide-abuse-heading">
        <h2 id="guide-abuse-heading">Can someone else abuse your certificate link?</h2>
        <div className="guideGrid">
          <div className="guideCard">
            <h3>Can anyone hijack or refresh it?</h3>
            <p>
              <strong>No.</strong> Public <code>ismadeofmeat.com/you</code> pages are strictly
              read-only. Only your hardware passkey on <code>botscantboop.com</code> can refresh
              your freshness timer, change your Bluesky DID, or update your profile link.
            </p>
          </div>

          <div className="guideCard">
            <h3>What if a bot pastes my link in its bio?</h3>
            <p>
              Because certificates are public URLs, a stranger could copy your link — which is why{' '}
              <strong>Advanced</strong> lets you optionally bind <strong>one</strong> Bluesky DID
              and <strong>one</strong> external profile URL (<code>rel="me"</code>). Visitors
              clicking from an unrelated bot bio immediately spot the mismatch.
            </p>
          </div>

          <div className="guideCard">
            <h3>How do I verify someone live in a DM?</h3>
            <p>
              Don’t rely on a static bio link alone — send a single-use <code>/b/:id</code> boop
              card or <code>/g/:id</code> group roll-call. Copying someone else’s Meat Certificate
              cannot answer a fresh live passkey challenge.
            </p>
          </div>

          <div className="guideCard">
            <h3>Returning later or forgot your handle?</h3>
            <p>
              Just boop once on <code>botscantboop.com</code> (or tap{' '}
              <strong>Use synced passkey</strong> on a new device). Your passkey automatically
              retrieves your handle, refreshes it back to <strong>Prime Cut</strong>, and unlocks
              your settings.
            </p>
          </div>
        </div>
      </section>

      <section className="panel inside guideTech" aria-labelledby="guide-tech-heading">
        <h2 id="guide-tech-heading">Privacy &amp; under the hood</h2>
        <p>Built for curious minds who like peeking behind the curtain.</p>
        <ul>
          <li>
            <strong>No email sign-up.</strong> The service stores public credential data, boop
            records, and any public profile information or challenge messages you add.
          </li>
          <li>
            <strong>Invisible Turnstile privacy:</strong> First-time passkey registrations run an
            invisible Cloudflare Turnstile check in accordance with Cloudflare’s{' '}
            <a
              href="https://www.cloudflare.com/turnstile-privacy-policy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Turnstile Privacy Addendum ↗
            </a>
            .
          </li>
          <li>
            <strong>Real-time Server-Sent Events:</strong> Live duel replies (
            <code>/api/duel/:id/stream</code>) and Group Roll-Calls (
            <code>/api/group/:id/stream</code>) stream in real time with D1 cross-edge sync and
            polling fallback.
          </li>
          <li>
            <strong>Zero-dependency 1200×630 PNG cards:</strong> Every OpenGraph preview and
            downloadable card is rendered directly inside the Cloudflare Worker from TrueType font
            outlines — no headless browser needed.
          </li>
          <li>
            <strong>Synced passkey recovery:</strong> Discoverable WebAuthn credentials travel
            across your devices so you can pick up your Meat Certificate on a new phone or laptop.
          </li>
        </ul>
      </section>

      <div className="panel inside guideActions">
        <button type="button" className="primary" onClick={onBack}>
          Go boop something →
        </button>
        <a
          href="https://github.com/naval777/botscantboop"
          target="_blank"
          rel="noopener noreferrer"
          className="secondary source"
        >
          <Icon name="code" />
          View on GitHub ↗
        </a>
        <small>
          Open source · MIT license · Inspired by{' '}
          <a
            href="https://www.terrybisson.com/theyre-made-out-of-meat-2/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Terry Bisson’s 1991 classic, “They’re Made Out of Meat” ↗
          </a>
        </small>
      </div>
    </article>
  )
}
