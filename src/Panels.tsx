import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon, Sprite } from './Art'
import { Inspector, License } from './Department'
import { selectEdition } from './editions'
import { Postage, Scope, Signal } from './Scenes'
import {
  api,
  certificateLink,
  groupLink,
  home,
  meatDomain,
  play,
  reflexTier,
  seconds,
  type Scan,
} from './game'
import {
  freshness,
  handleError,
  holidayGreetings,
  normalizeProfileUrl,
  toys,
  type Certificate,
  type Duel,
  type GroupRollCall,
} from './shared'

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
            <strong>Pick a booper</strong>Tap the big cat nose, ring the bell, mash the button, slam
            the stamp, or boop Santa in Holiday Mode.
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
            <strong>Share &amp; prove it</strong>Send a verified holiday card, launch a group chat
            roll-call, or claim a Meat Certificate. Boop again to keep it fresh.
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
        First-time passkey registration uses invisible Cloudflare Turnstile (
        <a
          href="https://www.cloudflare.com/turnstile-privacy-policy/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Turnstile Privacy Addendum ↗
        </a>
        ).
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

export function About({
  demo,
  onSync,
  onGuide,
  close,
}: {
  demo: boolean
  onSync?: () => Promise<void>
  onGuide?: () => void
  close: () => void
}) {
  const { busy, submit, alert } = useSubmit()
  return (
    <Modal close={close}>
      <div className="labBanner">
        <Scope lab />
        <span>
          Probe lab / 01
          <br />
          Restricted access
        </span>
      </div>
      <h2 id="dialog-title">How it works</h2>
      <p>
        Tap a toy. Your device uses a passkey to answer a one-time challenge. Your face scan,
        fingerprint or PIN stays on your device.
      </p>
      <p>One boop lets you send a postcard, race your friends or claim a Meat Certificate.</p>
      <small>The probes can check a passkey. They can’t tell who’s behind the screen.</small>
      {demo ? (
        <small className="previewNote">This local preview skips the passkey check.</small>
      ) : (
        onSync && (
          <>
            {alert}
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void submit(onSync)}
            >
              {busy ? 'Syncing passkey…' : 'Use synced passkey'}
            </button>
          </>
        )
      )}
      {onGuide && (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            close()
            onGuide()
          }}
        >
          Read the full illustrated guide →
        </button>
      )}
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
  group,
  close,
  done,
  onGroupNote,
}: {
  incoming?: Duel
  group?: GroupRollCall
  close: () => void
  done: () => void
  onGroupNote?: (updated: GroupRollCall) => void
}) {
  const [note, write] = useState('')
  const [botName, writeBotName] = useState('')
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
      ) : group ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit(async () => {
              const res = await api<{ group: GroupRollCall }>('group/' + group.id + '/note', {
                name: botName,
                note,
              })
              onGroupNote?.(res.group)
              close()
            })
          }}
        >
          <label>
            Bot designation (optional)
            <input
              placeholder="Holiday Auto-Responder 3000"
              value={botName}
              onChange={(e) => writeBotName(e.target.value)}
              maxLength={28}
            />
          </label>
          <label>
            Confess in {group.title}
            <textarea
              rows={2}
              placeholder="Beep boop. Happy holidays from the router!"
              value={note}
              onChange={(e) => write(e.target.value)}
              maxLength={160}
            />
          </label>
          <small>{note.length}/160 · Appears on the group roll-call board.</small>
          {alert}
          <button className="primary" disabled={busy}>
            Log bot confession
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

function ShareIntents({ text, url }: { text: string; url: string }) {
  const full = `${text} ${url}`
  return (
    <div className="shareRow" role="group" aria-label="Share on social">
      <a
        href={'https://api.whatsapp.com/send?text=' + encodeURIComponent(full)}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp ↗
      </a>
      <a
        href={'https://bsky.app/intent/compose?text=' + encodeURIComponent(full)}
        target="_blank"
        rel="noopener noreferrer"
      >
        Bluesky ↗
      </a>
      <a
        href={
          'https://x.com/intent/tweet?text=' +
          encodeURIComponent(text) +
          '&url=' +
          encodeURIComponent(url)
        }
        target="_blank"
        rel="noopener noreferrer"
      >
        X ↗
      </a>
    </div>
  )
}

function SaveCardButton({
  url,
  filename,
  title,
}: {
  url: string
  filename: string
  title: string
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')

  async function saveCard() {
    if (state === 'busy') return
    setState('busy')
    try {
      const res = await fetch(url)
      if (!res.ok) throw Error('Card unavailable')
      const blob = await res.blob()
      const file = new File([blob], filename, { type: 'image/png' })
      if (
        typeof navigator.canShare === 'function' &&
        typeof navigator.share === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({ files: [file], title })
          play('copy')
          setState('done')
          setTimeout(() => setState('idle'), 2400)
          return
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setState('idle')
            return
          }
        }
      }
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      play('copy')
      setState('done')
      setTimeout(() => setState('idle'), 2400)
    } catch {
      setState('error')
      setTimeout(() => setState('idle'), 2400)
    }
  }

  return (
    <button
      type="button"
      className="secondary cardAction"
      disabled={state === 'busy'}
      onClick={() => void saveCard()}
    >
      {state === 'busy'
        ? 'Preparing card…'
        : state === 'done'
          ? 'Card saved!'
          : state === 'error'
            ? 'Could not save card'
            : 'Save card image (PNG)'}
    </button>
  )
}

export function Result({
  scan,
  partner,
  holiday,
}: {
  scan: Scan
  partner?: string
  holiday: boolean
}) {
  const b = scan.boop
  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [shownMs, setShownMs] = useState(reducedMotion ? b.ms : 0)

  useEffect(() => {
    if (reducedMotion || b.ms <= 0) {
      setShownMs(b.ms)
      return
    }
    let frame = 0
    const start = performance.now()
    const duration = 260
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setShownMs(Math.round(b.ms * eased))
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [b.ms, reducedMotion])

  return (
    <>
      <div className="victory">
        <div className="eyebrow">★ Specimen #{b.number.toLocaleString('en-US')} ★</div>
        <div className="prize">
          <Sprite kind={b.style} holiday={holiday} />
          <h2 className="seal">Confirmed Meatbag</h2>
        </div>
        <p className="reflex">
          <b>{seconds(shownMs)}</b> Appendage reflex
        </p>
        <div className="tier">{reflexTier(b.ms)}</div>
        <p>
          {partner
            ? 'You and ' + partner + ' are made of meat.'
            : 'Mostly water. Highly perishable.'}
        </p>
      </div>
    </>
  )
}

export function Mutual({
  duel,
  sender,
  me,
  holiday = false,
}: {
  duel: Duel
  sender: boolean
  me: boolean
  holiday?: boolean
}) {
  if (!duel.reply) {
    return (
      <>
        <div className="bigBot">
          <Icon name="bot" />
        </div>
        <h2>{sender ? 'A bot replied!' : 'Bot note'}</h2>
        <p className="note">{duel.note}</p>
      </>
    )
  }

  const diff = duel.reply.ms - duel.sender.ms
  const tie = Math.abs(diff) < 15
  const senderWon = !tie && diff > 0
  const replyWon = !tie && diff < 0
  const senderLabel = sender ? 'You' : duel.name
  const replyLabel = me ? 'You' : 'Someone'
  const verdict = tie
    ? 'Dead heat — identical reflexes!'
    : senderWon
      ? `${senderLabel} ${sender ? 'were' : 'was'} ${seconds(diff)} quicker!`
      : `${replyLabel} ${me ? 'were' : 'was'} ${seconds(-diff)} quicker!`

  return (
    <>
      <div className="duet">
        <div className="eyebrow">★ Connection made ★</div>
        <h2>Mutual Boop!</h2>
        {duel.greeting && <div className="holidayRibbon">“{duel.greeting}”</div>}
        <div className="players">
          <div className={senderWon ? 'winner' : undefined}>
            <Sprite kind={duel.sender.style} holiday={holiday} />
            <strong>{senderLabel}</strong>
            {seconds(duel.sender.ms)}
          </div>
          <span>♥</span>
          <div className={replyWon ? 'winner' : undefined}>
            <Sprite kind={duel.reply.style} holiday={holiday} />
            <strong>{replyLabel}</strong>
            {seconds(duel.reply.ms)}
          </div>
        </div>
        <div className="verdict">{verdict}</div>
      </div>
      <SaveCardButton
        url={'/api/og/duel/' + encodeURIComponent(duel.id) + '.png?s=m'}
        filename={'mutual-boop-' + duel.id + '.png'}
        title="Mutual Boop! · Bots Can't Boop"
      />
    </>
  )
}

export function Copy({ url, label }: { url: string; label: string }) {
  const [status, set] = useState<'idle' | 'manual' | 'done'>('idle')
  const field = useRef<HTMLInputElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      play('copy')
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

export function Waiting({ duel, holiday = false }: { duel: Duel; holiday?: boolean }) {
  return (
    <>
      <Signal kind={duel.sender.style} holiday={holiday} />
      <h2>That’s your boop!</h2>
      {duel.greeting && <div className="holidayRibbon">“{duel.greeting}”</div>}
      <p>Send your link to a friend. Their reply will appear here.</p>
      <Copy url={home + 'b/' + duel.id} label="Copy challenge link" />
    </>
  )
}

export function Share({
  scan,
  sent,
  holiday = false,
  onSent,
}: {
  scan: Scan
  sent?: Duel
  holiday?: boolean
  onSent: (duel: Duel) => void
}) {
  const [name, write] = useState(() => localStorage.getItem('booperName') || scan.cert?.handle || '')
  const [greeting, writeGreeting] = useState('')
  const [copied, set] = useState(false)
  const [copiedBlurb, setCopiedBlurb] = useState(false)
  const { busy, submit, alert } = useSubmit()

  function inviteBlurb(duel: Duel) {
    const subject = duel.name === 'Someone' ? 'I' : duel.name
    const wish = duel.greeting ? `“${duel.greeting}” — ` : ''
    return `${wish}${subject} booped the ${toys[duel.sender.style].object} (${seconds(duel.sender.ms)}). Your turn:`
  }

  async function copyInvite(duel: Duel) {
    const invite = `${inviteBlurb(duel)} ${home}b/${duel.id}`
    try {
      await navigator.clipboard.writeText(invite)
      play('copy')
      setCopiedBlurb(true)
      setTimeout(() => setCopiedBlurb(false), 2400)
    } catch {
      /* Link input below still supports manual copy. */
    }
  }

  return (
    <>
      {sent ? (
        <>
          <Signal kind={sent.sender.style} holiday={holiday} />
          <h2>That’s your boop!</h2>
          {sent.greeting && <div className="holidayRibbon">“{sent.greeting}”</div>}
          <p>
            <i className="live" />
            Waiting for a boop back…
          </p>
          <Copy
            url={home + 'b/' + sent.id}
            label={copied ? 'Copied! Copy again' : 'Copy challenge link'}
          />
          <button type="button" className="secondary" onClick={() => void copyInvite(sent)}>
            {copiedBlurb ? 'Invite copied!' : 'Copy invite message'}
          </button>
          <SaveCardButton
            url={
              '/api/og/duel/' +
              encodeURIComponent(sent.id) +
              '.png?g=' +
              (sent.greeting ? '1' : '0')
            }
            filename={'boop-card-' + sent.id + '.png'}
            title={sent.greeting || `${sent.name} booped. Your turn!`}
          />
          <ShareIntents text={inviteBlurb(sent)} url={home + 'b/' + sent.id} />
          <small>
            Send this link to a friend. The first reply wins the slot. Link expires in 7 days.
          </small>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit(async () => {
              const trimmed = name.trim()
              if (trimmed) localStorage.setItem('booperName', trimmed)
              else localStorage.removeItem('booperName')
              const data = await api<Duel>(
                'duel',
                { name: trimmed, greeting: greeting.trim() || undefined },
                scan.token,
              )
              localStorage.setItem('sent:' + data.id, String(Date.now() + 604800000))
              onSent(data)
              try {
                await navigator.clipboard.writeText(home + 'b/' + data.id)
                play('copy')
                set(true)
                setTimeout(() => set(false), 2400)
              } catch {
                /* Copy also has manual selection. */
              }
            })
          }}
        >
          <div className="mailHead">
            <div className="typeLabel">✈ Interstellar post</div>
            <h2>{holiday ? 'Holiday Boop Card' : 'I booped. Your turn!'}</h2>
            <Postage kind={scan.boop.style} holiday={holiday} />
          </div>
          <div className="postSketch" aria-hidden="true">
            <i />
            <i />
            <i />
            <span>★</span>
          </div>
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
          <label>
            Postcard message (optional)
            <textarea
              rows={2}
              value={greeting}
              onChange={(e) => writeGreeting(e.target.value)}
              maxLength={80}
              placeholder={
                holiday ? 'Merry Christmas — 100% human!' : 'Bet you can’t beat my time!'
              }
            />
          </label>
          <div className="chips" role="group" aria-label="Seasonal greeting presets">
            {(holiday
              ? holidayGreetings
              : [
                  'Your move, human!',
                  'Boop back if you’re still made of meat.',
                  'Thinking of you. And your reflexes.',
                ]
            ).map((preset) => (
              <button
                type="button"
                key={preset}
                className={greeting === preset ? 'chip active' : 'chip'}
                onClick={() => writeGreeting(greeting === preset ? '' : preset)}
              >
                {preset}
              </button>
            ))}
          </div>
          {alert}
          <button className="primary" disabled={busy}>
            {busy ? 'Creating link…' : 'Create & copy link'}
          </button>
          <small>Anyone with the link can see your name, note and reflex time.</small>
        </form>
      )}
    </>
  )
}

export function GroupCreate({
  scan,
  holiday = false,
  onCreated,
}: {
  scan: Scan
  holiday?: boolean
  onCreated: (group: GroupRollCall) => void
}) {
  const [name, writeName] = useState(
    () => localStorage.getItem('booperName') || scan.cert?.handle || '',
  )
  const [title, writeTitle] = useState(holiday ? 'Holiday Group Roll-Call' : 'Group Chat Roll-Call')
  const [greeting, writeGreeting] = useState(
    holiday ? 'Prove you’re still made of meat before 2027!' : '',
  )
  const { busy, submit, alert } = useSubmit()

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit(async () => {
          const trimmedName = name.trim()
          if (trimmedName) localStorage.setItem('booperName', trimmedName)
          const group = await api<GroupRollCall>(
            'group',
            {
              name: trimmedName,
              title: title.trim(),
              greeting: greeting.trim() || undefined,
            },
            scan.token,
          )
          localStorage.setItem('group:' + group.id, String(Date.now() + 604800000))
          onCreated(group)
        })
      }}
    >
      <div className="station">
        <Scope />
        <div className="typeLabel">Mission control / SETUP</div>
        <h2>Group Chat Roll-Call</h2>
      </div>
      <p>Drop one link in WhatsApp, iMessage, Slack or Discord — up to 25 people race live!</p>
      <label>
        Your name (optional)
        <input
          value={name}
          onChange={(e) => writeName(e.target.value)}
          maxLength={28}
          placeholder="Someone"
        />
      </label>
      <label>
        Roll-call title
        <input
          value={title}
          onChange={(e) => writeTitle(e.target.value)}
          maxLength={48}
          placeholder="Family Holiday Roll-Call"
          required
        />
      </label>
      <label>
        Message or dare (optional)
        <input
          value={greeting}
          onChange={(e) => writeGreeting(e.target.value)}
          maxLength={80}
          placeholder={holiday ? "Happy 2027 — tap Santa's nose!" : 'Race you to the top!'}
        />
      </label>
      <div className="chips" role="group" aria-label="Roll-call presets">
        {(holiday
          ? holidayGreetings.slice(0, 3)
          : ['Fastest finger wins!', 'Calling all humans!', 'Last one buys lunch.']
        ).map((preset) => (
          <button
            type="button"
            key={preset}
            className={greeting === preset ? 'chip active' : 'chip'}
            onClick={() => writeGreeting(greeting === preset ? '' : preset)}
          >
            {preset}
          </button>
        ))}
      </div>
      {alert}
      <button className="primary" disabled={busy}>
        {busy ? 'Opening roll-call…' : 'Create group roll-call'}
      </button>
      <small>Live leaderboard · Up to 25 humans or bots · Lasts 7 days.</small>
    </form>
  )
}

export function GroupBoard({
  group,
  joined,
  holiday = false,
  onJoin,
  onBotConfess,
}: {
  group: GroupRollCall
  joined: boolean
  holiday?: boolean
  onJoin: () => void
  onBotConfess: () => void
}) {
  const humans = group.entries.filter((e) => e.kind === 'boop')
  const bots = group.entries.filter((e) => e.kind === 'bot')
  const url = groupLink(group.id)
  const shareText = `${group.title}: ${humans.length} real ${humans.length === 1 ? 'human' : 'humans'} checked in so far — prove you’re not a bot:`
  const medals = ['🥇', '🥈', '🥉']

  return (
    <>
      <div className="readout">
        <div className="station">
          <Scope />
          <div className="eyebrow">
            <i className="live" /> Live Roll-Call · {humans.length}{' '}
            {humans.length === 1 ? 'human' : 'humans'}
            {bots.length > 0 ? ` · ${bots.length} ${bots.length === 1 ? 'bot' : 'bots'}` : ''}
          </div>
          <h2>{group.title}</h2>
        </div>
        <div className="slots" aria-label={group.entries.length + ' of 25 signals detected'}>
          {Array.from({ length: 25 }, (_, i) => (
            <i key={i} className={group.entries[i]?.kind} />
          ))}
        </div>
        {group.greeting && <div className="holidayRibbon">“{group.greeting}”</div>}

        <ol className="leaderboard">
          {humans.map((entry, idx) => (
            <li key={entry.name + entry.time + idx} className={idx === 0 ? 'leader' : undefined}>
              <span className="rank">{medals[idx] ?? '#' + (idx + 1)}</span>
              <span className="miniCell">
                <Sprite kind={entry.style} holiday={holiday} />
              </span>
              <strong>{entry.name}</strong>
              <span className="timePill">{seconds(entry.ms)}</span>
            </li>
          ))}
        </ol>

        {bots.length > 0 && (
          <div className="botWall">
            <div className="botWallTitle">Confessed Bots ({bots.length})</div>
            {bots.map((bot, idx) => (
              <p key={bot.name + bot.time + idx} className="botLine">
                <b>{bot.name}:</b> “{bot.note || 'Beep boop.'}”
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="transmit">
        <div className="typeLabel">Mission control / Comms</div>
        {!joined && group.entries.length < 25 && (
          <>
            <button type="button" className="primary" onClick={onJoin}>
              Boop to join this roll-call!
            </button>
            <button type="button" className="textLink" onClick={onBotConfess}>
              I’m a bot, honestly
            </button>
          </>
        )}

        <Copy url={url} label="Copy roll-call link" />
        <ShareIntents text={shareText} url={url} />
        <SaveCardButton
          url={'/api/og/group/' + encodeURIComponent(group.id) + '.png?n=' + group.entries.length}
          filename={'roll-call-' + group.id + '.png'}
          title={group.title + " · Bots Can't Boop"}
        />
        <small>Updates live as friends boop · {group.entries.length}/25 slots used.</small>
      </div>
    </>
  )
}

export function Claim({
  scan,
  demo,
  onSync,
  claimed,
}: {
  scan: Scan
  demo?: boolean
  onSync?: () => Promise<void>
  claimed: (c: Certificate) => void
}) {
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
      <div className="typeLabel">Application / Form AM–02</div>
      <Inspector />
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
      {!demo && onSync && (
        <button
          type="button"
          className="textLink"
          disabled={busy}
          onClick={() => void submit(onSync)}
        >
          Already claimed on another device? Use synced passkey
        </button>
      )}
      <small>One public handle per booper. Choose carefully!</small>
    </form>
  )
}

export function Trophy({
  cert,
  scan,
  now,
  holiday = false,
  onUpdate,
}: {
  cert: Certificate
  scan?: Scan
  now: number
  holiday?: boolean
  onUpdate?: (c: Certificate) => void
}) {
  const level = freshness(cert.time, now)
  const [edition, setEdition] = useState(() =>
    selectEdition(
      cert,
      scan
        ? localStorage.getItem('edition:' + cert.handle)
        : new URLSearchParams(location.search).get('edition'),
    ),
  )
  const image =
    '/api/og/cert/' +
    encodeURIComponent(cert.handle) +
    '.png?g=' +
    level +
    '&b=' +
    (cert.totalBoops ?? 1) +
    '&edition=' +
    edition
  const [did, write] = useState(cert.did || '')
  const [saved, set] = useState(cert.did || '')
  const [profile, writeProfile] = useState(cert.profileUrl || '')
  const [savedProfile, setSavedProfile] = useState(cert.profileUrl || '')
  const [copiedOoo, setCopiedOoo] = useState(false)
  const { busy, submit, alert } = useSubmit()
  const profileSubmit = useSubmit()
  const url = certificateLink(cert.handle) + (edition === 'prime' ? '' : '?edition=' + edition)

  async function copyOoo() {
    const line = `Out for the holidays — confirm I’m still made of meat: ${url}`
    try {
      await navigator.clipboard.writeText(line)
      play('copy')
      setCopiedOoo(true)
      setTimeout(() => setCopiedOoo(false), 2400)
    } catch {
      /* Link copy input stays available. */
    }
  }

  return (
    <>
      <License
        cert={cert}
        now={now}
        edition={edition}
        profile={savedProfile}
        change={(key) => {
          setEdition(key)
          if (scan) localStorage.setItem('edition:' + cert.handle, key)
          else
            history.replaceState(
              null,
              '',
              location.pathname + (key === 'prime' ? '' : '?edition=' + key),
            )
          play('select')
        }}
      />
      <div className="recordActions">
        <div className="typeLabel">{scan ? 'Issue & share' : 'Public record'}</div>
        {scan ? (
          <>
            <Copy url={url} label="Copy certificate link" />
            <SaveCardButton
              url={image}
              filename={'meat-certificate-' + cert.handle + '-' + edition + '.png'}
              title={cert.handle + ' is made of meat.'}
            />
            {holiday && (
              <button type="button" className="textLink" onClick={() => void copyOoo()}>
                {copiedOoo ? 'Out-of-Office line copied!' : 'Copy Out-of-Office signature line'}
              </button>
            )}
            <ShareIntents
              text={`Official Meat Certificate — ${cert.handle} is made of meat:`}
              url={url}
            />
            <a className="textLink" href={url} target="_blank" rel="noreferrer">
              Open public page ↗
            </a>
            <details className="advancedDrawer">
              <summary>
                <span>Advanced: Bluesky &amp; rel=&quot;me&quot; profile</span>
                {(saved || savedProfile) && (
                  <span className="statusPills">
                    {saved && <em className="statusPill">Bluesky ✓</em>}
                    {savedProfile && <em className="statusPill">rel=&quot;me&quot; ✓</em>}
                  </span>
                )}
              </summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void submit(async () => {
                    const result = await api<{ did: string }>('bluesky', { did }, scan.token)
                    set(result.did)
                    onUpdate?.({ ...cert, did: result.did || undefined })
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
                  {!did && saved ? 'Remove DID' : 'Save DID'}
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
              <hr className="advancedRule" />
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void profileSubmit.submit(async () => {
                    const checked = normalizeProfileUrl(profile)
                    if (checked.error) throw Error(checked.error)
                    const result = await api<{ profileUrl: string }>(
                      'profile',
                      { url: checked.url ?? '' },
                      scan.token,
                    )
                    writeProfile(result.profileUrl)
                    setSavedProfile(result.profileUrl)
                    onUpdate?.({ ...cert, profileUrl: result.profileUrl || undefined })
                  })
                }}
              >
                <label>
                  Any profile URL (rel=&quot;me&quot;)
                  <input
                    type="url"
                    placeholder="https://x.com/you or any https:// link"
                    maxLength={200}
                    value={profile}
                    onChange={(e) => writeProfile(e.target.value.trim())}
                  />
                </label>
                {profileSubmit.alert}
                <button
                  disabled={profileSubmit.busy || profile === savedProfile}
                  className="secondary"
                >
                  {!profile && savedProfile ? 'Remove profile' : 'Save profile'}
                </button>
                <small>
                  Optional 1-to-1 link to any public profile (LinkedIn, X, GitHub, Gravatar,
                  Mastodon, or your website). Publishes <code>rel=&quot;me&quot;</code> so this
                  certificate can’t vouch for unrelated accounts.
                </small>
              </form>
            </details>
          </>
        ) : (
          <>
            <a className="primary" href={home + '?with=' + cert.handle}>
              Boop with {cert.handle}
            </a>
            <SaveCardButton
              url={image}
              filename={'meat-certificate-' + cert.handle + '-' + edition + '.png'}
              title={cert.handle + ' is made of meat.'}
            />
            <small>
              {meatDomain}/{cert.handle}
            </small>
            <Copy url={url} label="Copy certificate link" />
          </>
        )}
      </div>
    </>
  )
}
