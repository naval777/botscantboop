import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon, Sprite } from './Art'
import { ago, api, certificateLink, home, meatDomain, seconds, type Scan } from './game'
import { freshness, grades, handleError, type Certificate, type Duel } from './shared'

export function Modal({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="panel"
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <button className="close" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
        {children}
      </div>
    </dialog>
  )
}

export function Help({ demo, close }: { demo: boolean; close: () => void }) {
  return (
    <Modal close={close}>
      <h2 id="dialog-title">How to play</h2>
      <ol className="instructions">
        <li>
          <Sprite kind="cat" />
          <div>
            <strong>Pick a booper</strong>Tap the big cat nose, ring the bell, mash the button or stamp
            away.
          </div>
        </li>
        <li>
          <Sprite kind="arcade" />
          <div>
            <strong>Get scanned</strong>
            {demo
              ? 'This local game skips the passkey. Tap to see your reflex time and specimen number.'
              : 'Unlock a passkey with your device. Your biometrics stay on your device.'}
          </div>
        </li>
        <li>
          <Sprite kind="stamp" />
          <div>
            <strong>Show off your meat</strong>Dare a friend to boop back or claim a Meat Certificate.
            Boop again to keep it fresh.
          </div>
        </li>
      </ol>
      <button className="primary" onClick={close}>
        Got it!
      </button>
      <small>
        {demo
          ? 'Local preview with a sample starting count. '
          : 'A boop shows someone unlocked a passkey on a device. It can’t identify them or tell you who wrote their messages. '}
      </small>
      <small>
        Domain inspired by{' '}
        <a
          href="https://www.terrybisson.com/theyre-made-out-of-meat-2/"
          target="_blank"
          rel="noreferrer"
        >
          Terry Bisson’s 1991 classic ↗
        </a>
      </small>
    </Modal>
  )
}

export function About({ demo, close }: { demo: boolean; close: () => void }) {
  return (
    <Modal close={close}>
      <div className="bigBot">
        <Icon name="bot" />
      </div>
      <h2 id="dialog-title">How it works</h2>
      <p>
        Tap a toy and your device signs a one-time challenge with a passkey. Your fingerprint, face scan
        or PIN stays on your device.
      </p>
      <p>
        One boop lets you challenge a friend and claim a certificate. Each new boop keeps your meat
        fresh.
      </p>
      <small>A boop records a passkey check. It can’t tell who’s behind the screen.</small>
      {demo && <small className="previewNote">This local preview skips the passkey check.</small>}
      <a
        href="https://github.com/naval777/botscantboop"
        target="_blank"
        rel="noopener noreferrer"
        className="primary source"
      >
        <Icon name="code" />
        View on GitHub ↗
      </a>
      <small>Open source · MIT license</small>
    </Modal>
  )
}

function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(fn: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, submit, alert: error ? <p role="alert">{error}</p> : null }
}
export function Bot({
  incoming,
  close,
  done,
}: {
  incoming?: Duel
  close: () => void
  done: () => void
}) {
  const [note, write] = useState('')
  const { busy, submit, alert } = useSubmit()
  return (
    <Modal close={close}>
      <div className="bigBot">
        <Icon name="bot" />
      </div>
      <h2 id="dialog-title">The Bot Slot</h2>
      <p>Ah, clean, dry silicon! Welcome home. We saved you a spot next to the router.</p>
      {incoming ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit(async () => {
              await api('duel/' + incoming.id + '/note', { note })
              done()
            })
          }}
        >
          <label>
            Send {incoming.name} a bot note
            <textarea
              rows={3}
              placeholder="Beep boop."
              value={note}
              onChange={(e) => write(e.target.value)}
              maxLength={280}
            />
          </label>
          <small>
            {note.length}/280 · This replies instead of a boop. Anyone with the link can read it.
          </small>
          {alert}
          <button className="primary" disabled={busy}>
            Send bot note
          </button>
        </form>
      ) : (
        <button className="primary" onClick={close}>
          Beep boop, goodbye
        </button>
      )}
    </Modal>
  )
}

export function Result({ scan, partner }: { scan: Scan; partner?: string }) {
  const b = scan.boop
  return (
    <>
      <div className="eyebrow">Specimen #{b.number.toLocaleString('en-US')}</div>
      <h2 className="seal">
        Confirmed
        <br />
        Meatbag
      </h2>
      <p className="reflex">
        Appendage reflex <b>{seconds(b.ms)}</b>
      </p>
      <p>{partner ? 'You and ' + partner + ' are made of meat.' : 'Mostly water. Highly perishable.'}</p>
    </>
  )
}

export function Mutual({ duel, sender, me }: { duel: Duel; sender: boolean; me: boolean }) {
  return duel.reply ? (
    <>
      <div className="eyebrow">Two of them?!</div>
      <h2>Mutual Boop!</h2>
      <div className="players">
        <div>
          <Sprite kind={duel.sender.style} />
          <strong>{sender ? 'You' : duel.name}</strong>
          {seconds(duel.sender.ms)}
        </div>
        <span>♥</span>
        <div>
          <Sprite kind={duel.reply.style} />
          <strong>{me ? 'You' : 'Someone'}</strong>
          {seconds(duel.reply.ms)}
        </div>
      </div>
      <p>Two meatbags, one tiny corner of the internet.</p>
    </>
  ) : (
    <>
      <div className="bigBot">
        <Icon name="bot" />
      </div>
      <h2>{sender ? 'A bot replied!' : 'Bot note'}</h2>
      <p className="note">{duel.note}</p>
    </>
  )
}

export function Copy({ url, label }: { url: string; label: string }) {
  const [status, set] = useState<'idle' | 'manual' | 'done'>('idle')
  const field = useRef<HTMLInputElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      set('done')
      setTimeout(() => set('idle'), 2400)
    } catch {
      field.current?.select()
      set('manual')
    }
  }
  return (
    <>
      <input
        ref={field}
        aria-label="Share link"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button className="primary" onClick={copy}>
        {status === 'done' ? 'Copied!' : label}
      </button>
      {typeof navigator.share === 'function' && (
        <button
          className="textLink"
          onClick={() =>
            navigator.share({ url }).catch((err) => {
              if (err.name !== 'AbortError') {
                field.current?.select()
                set('manual')
              }
            })
          }
        >
          Share…
        </button>
      )}
      {status === 'manual' && <small>Copy the selected link to share it.</small>}
    </>
  )
}

export function Waiting({ duel }: { duel: Duel }) {
  return (
    <>
      <div className="mini">
        <Sprite kind={duel.sender.style} />
      </div>
      <h2>That’s your boop!</h2>
      <p>Send your link to a friend. Their reply will appear here.</p>
      <Copy url={home + 'b/' + duel.id} label="Copy challenge link" />
    </>
  )
}

export function Share({
  scan,
  sent,
  onSent,
}: {
  scan: Scan
  sent?: Duel
  onSent: (duel: Duel) => void
}) {
  const [name, write] = useState('')
  const [copied, set] = useState(false)
  const { busy, submit, alert } = useSubmit()
  return (
    <>
      <div className="mini">
        <Sprite kind={scan.boop.style} />
      </div>
      <h2>I booped. Your turn!</h2>
      {sent ? (
        <>
          <p>
            <i className="live" />
            Waiting for a boop back…
          </p>
          <Copy
            url={home + 'b/' + sent.id}
            label={copied ? 'Copied! Copy again' : 'Copy challenge link'}
          />
          <small>
            Send this link to a friend. The first reply wins the slot. Link expires in 7 days.
          </small>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit(async () => {
              const data = await api<Duel>('duel', { name }, scan.token)
              localStorage.setItem('sent:' + data.id, String(Date.now() + 604800000))
              onSent(data)
              try {
                await navigator.clipboard.writeText(home + 'b/' + data.id)
                set(true)
                setTimeout(() => set(false), 2400)
              } catch {
                /* Copy also has manual selection. */
              }
            })
          }}
        >
          <p>Challenge a friend to boop back.</p>
          <label>
            First name (optional)
            <input
              value={name}
              onChange={(e) => write(e.target.value)}
              maxLength={28}
              placeholder="Someone"
              autoComplete="given-name"
            />
          </label>
          {alert}
          <button className="primary" disabled={busy}>
            {busy ? 'Creating link…' : 'Create & copy link'}
          </button>
          <small>Anyone with the link can see your name and reflex time.</small>
        </form>
      )}
    </>
  )
}

export function Claim({ scan, claimed }: { scan: Scan; claimed: (c: Certificate) => void }) {
  const [handle, write] = useState('')
  const { busy, submit, alert } = useSubmit()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit(async () => {
          const error = handleError(handle)
          if (error) throw Error(error)
          claimed(await api<Certificate>('claim', { handle }, scan.token))
        })
      }}
    >
      <div className="mini">
        <Sprite kind="stamp" />
      </div>
      <h2>Claim your Meat Certificate</h2>
      <label>
        Public handle
        <input
          placeholder="your-name"
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={24}
          value={handle}
          required
          onChange={(e) => write(e.target.value.trim().toLowerCase())}
        />
      </label>
      <p>
        {meatDomain}/<b>{handle || 'your-name'}</b>
      </p>
      {alert}
      <button className="primary" disabled={busy}>
        Stamp my certificate
      </button>
      <small>One public handle per booper. Choose carefully!</small>
    </form>
  )
}

export function Trophy({ cert, scan, now }: { cert: Certificate; scan?: Scan; now: number }) {
  const level = freshness(cert.time, now)
  const month = new Date(cert.time).toLocaleString('en', { month: 'long' })
  const [did, write] = useState(cert.did || '')
  const [saved, set] = useState(cert.did || '')
  const { busy, submit, alert } = useSubmit()
  const url = certificateLink(cert.handle)
  return (
    <>
      <div className={'certificate level' + level}>
        <div className="dept">Department of Ambient Meat</div>
        <div className="mini">
          <Sprite kind={cert.style} />
        </div>
        <h2>
          <em>{cert.handle}</em> is made of meat.
        </h2>
        <div className="fresh">{grades[level]}</div>
        <p>
          {
            [
              'Actively metabolizing.',
              'Still probably cellular.',
              'Sniff test advised.',
              'Unrefrigerated since ' + month + '.',
            ][level]
          }
        </p>
        <small>Last check-in {ago(cert.time, now)}</small>
      </div>
      {scan ? (
        <>
          <Copy url={url} label="Copy certificate link" />
          <a className="textLink" href={url} target="_blank" rel="noreferrer">
            Open public page ↗
          </a>
          <details>
            <summary>Bluesky handle</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void submit(async () => {
                  const result = await api<{ did: string }>('bluesky', { did }, scan.token)
                  set(result.did)
                })
              }}
            >
              <p>
                @{cert.handle}.{meatDomain}
              </p>
              <label>
                Bluesky DID
                <input
                  placeholder="did:plc:…"
                  value={did}
                  onChange={(e) => write(e.target.value.trim())}
                />
              </label>
              {alert}
              <button disabled={busy || did === saved} className="secondary">
                {did ? 'Save DID' : 'Remove DID'}
              </button>
              <small>
                {location.hostname === 'botscantboop.com'
                  ? saved
                    ? 'DID published. Verify the handle in Bluesky settings.'
                    : 'Paste the DID from Bluesky’s change handle screen.'
                  : 'Local preview only. DNS and Bluesky are unchanged.'}{' '}
                Freshness never disables your handle.
              </small>
            </form>
          </details>
        </>
      ) : (
        <>
          <a className="primary" href={home + '?with=' + cert.handle}>
            Boop with {cert.handle}
          </a>
          <small>
            {meatDomain}/{cert.handle}
          </small>
        </>
      )}
    </>
  )
}
