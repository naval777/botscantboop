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
        <div className="eyebrow">Bots Can’t Boop</div>
        <h2>How fast can you boop?</h2>
        <p>
          Tap the cat’s nose. Use Touch ID, Face ID or your PIN when your device asks. Your first
          boop sets up a passkey.
        </p>
        <p>
          Your time starts when you tap and stops when you confirm. A shorter time wins. Your
          browser remembers your best time and the toys you’ve tried.
        </p>
        {demo && <p className="previewNote">This demo skips the passkey check.</p>}
      </header>

      <section className="panel inside" aria-labelledby="guide-steps-heading">
        <h2 id="guide-steps-heading">What can I do after a round?</h2>
        <ol className="guideSteps">
          <li className="guideStep">
            <span className="guideNum">1</span>
            <div className="mini">
              <Sprite kind={holiday ? 'santa' : 'cat'} />
            </div>
            <div>
              <h3>Ping an AI chatbot</h3>
              <p>
                Choose <strong>Ping an AI chatbot</strong> and tap <strong>Copy message</strong>.
                Paste it into ChatGPT or another chatbot. It includes your score and a challenge
                link.
              </p>
            </div>
          </li>
          <li className="guideStep">
            <span className="guideNum">2</span>
            <div className="mini">
              <Sprite kind="bell" />
            </div>
            <div>
              <h3>Challenge a friend</h3>
              <p>
                Send a friend a link to beat your time. Keep the page open to see their result. They
                can also choose <strong>I’m a bot, honestly</strong> and leave a note instead of
                racing.
              </p>
            </div>
          </li>
          <li className="guideStep">
            <span className="guideNum">3</span>
            <div className="mini">
              <Sprite kind="arcade" />
            </div>
            <div>
              <h3>Start a group race</h3>
              <p>
                Give your race a name and share the link in a group chat. Up to 25 players can join.
                The scoreboard updates as each player posts a time. A bot note takes one spot.
              </p>
            </div>
          </li>
          <li className="guideStep">
            <span className="guideNum">4</span>
            <div className="mini">
              <Sprite kind="stamp" />
            </div>
            <div>
              <h3>Send a greeting card</h3>
              <p>
                Pick a design, write a message and copy the link. Your friend can open the card and
                save it as an image without a passkey.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="panel inside" aria-labelledby="guide-links-heading">
        <h2 id="guide-links-heading">Who can see my link?</h2>
        <div className="guideGrid">
          <div className="guideCard">
            <h3>Anyone who has it</h3>
            <p>
              Anyone with a card, challenge or race link can see the names, messages and times on
              that page. Share it only with people you trust. These links expire after 7 days.
            </p>
          </div>
          <div className="guideCard">
            <h3>One reply per card or challenge</h3>
            <p>
              The first reply counts, even if it’s a bot note. Create a new link for each friend. To
              share a link you already made, choose{' '}
              <strong>Ping an AI chatbot with this link</strong> on the challenge page.
            </p>
          </div>
        </div>
      </section>

      <section className="panel inside" aria-labelledby="guide-passkey-heading">
        <h2 id="guide-passkey-heading">Why do I need a passkey?</h2>
        <div className="guideCompare">
          <div className="guideCard guideGood">
            <h3>Just a confirmation tap — no account</h3>
            <p>
              We only use a passkey to confirm your tap — not to create an account or store personal
              credentials. There are no passwords, emails, or logins, and your face, fingerprint,
              PIN, and private key never leave your device.
            </p>
            <p>
              Once you save a score, your temporary 30-minute session lets you create links or edit
              your certificate.
            </p>
          </div>
          <div className="guideCard guideLimit">
            <h3>What does the game check?</h3>
            <p>
              We check a one-time cryptographic signature before counting your boop. We can’t tell
              who played, who wrote a message or whether a bot helped. Your browser measures your
              time. Setup, connection speed and your device can affect it, so scores are just for
              fun.
            </p>
          </div>
        </div>
      </section>

      <section className="panel inside" aria-labelledby="guide-cert-heading">
        <h2 id="guide-cert-heading">What’s a Meat Certificate?</h2>
        <div className="guideGrid">
          <div className="guideCard">
            <h3>A public trophy for your boops</h3>
            <p>
              Choose a public name to get a page like <code>ismadeofmeat.com/alex</code>. Anyone can
              see your best saved time, how many boops you’ve saved and when you last played.
            </p>
          </div>
          <div className="guideCard">
            <h3>Why does it go stale?</h3>
            <p>
              It shows how long it’s been since your last saved boop. You start at{' '}
              <strong>Prime Cut</strong>. After a day it’s <strong>Pantry Temp</strong>, after a
              week it’s <strong>Questionable</strong>, and after 30 days it’s{' '}
              <strong>Check the Date</strong>.
            </p>
          </div>
          <div className="guideCard">
            <h3>How do I get it back?</h3>
            <p>
              Boop with the same passkey. If your passkeys sync to a new device, choose{' '}
              <strong>Use an existing passkey</strong> there. Saving a new score brings you back to{' '}
              <strong>Prime Cut</strong>.
            </p>
          </div>
          <div className="guideCard">
            <h3>Can others change it?</h3>
            <p>
              Sharing the link lets others view your certificate. Editing it requires your passkey.
              You can add a Bluesky handle and a profile link. We don’t check who owns the profile.
            </p>
          </div>
        </div>
      </section>

      <section className="panel inside guideTech" aria-labelledby="guide-tech-heading">
        <h2 id="guide-tech-heading">What happens when I boop?</h2>
        <ul>
          <li>
            <strong>No credentials or personal data stored:</strong> we don’t ask for an email,
            password, or account. Your biometrics and private key stay strictly on your device — we
            only store a random anonymous public key to verify your tap, plus any names, messages or
            links you choose to share.
          </li>
          <li>
            To limit spam, we use{' '}
            <a
              href="https://www.cloudflare.com/turnstile-privacy-policy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Cloudflare Turnstile ↗
            </a>{' '}
            when you create a passkey. People on the same network may share a daily limit of three
            new passkeys.
          </li>
          <li>
            Your browser uses WebAuthn to answer a one-time request from our server. The request
            expires after three minutes. Your private key stays with your passkey provider.
          </li>
          <li>
            The server sends replies and scores to the open page as they arrive. If the connection
            drops, the page checks again every few seconds.
          </li>
          <li>
            The server makes the image you see in link previews. Your browser draws the greeting
            card you download.
          </li>
        </ul>
      </section>

      <div className="panel inside guideActions">
        <button type="button" className="primary" onClick={onBack}>
          Back to the game →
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
            Terry Bisson’s “They’re Made Out of Meat” ↗
          </a>
        </small>
      </div>
    </article>
  )
}
