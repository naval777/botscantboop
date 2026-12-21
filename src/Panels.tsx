import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Round, Score } from './round'
import { Icon, Sprite } from './Art'
import { Inspector, License } from './Department'
import { selectEdition } from './editions'
import { Envelope, Keepsake, letterFrom, printBlob } from './Greeting'
import { prints } from './cardArt'
import { Scope, Signal } from './Scenes'
import {
  ago,
  api,
  certificateLink,
  groupLink,
  home,
  meatDomain,
  play,
  recordTrackedDuel,
  recordTrackedGroup,
  type Scan,
} from './game'
import {
  boopTime,
  cardText,
  cardMessage,
  challengeTaunts,
  stationery,
  baseStyles,
  styles,
  noteLimit,
  type Design,
  freshness,
  handleError,
  holidayGreetings,
  normalizeProfileUrl,
  timeLeft,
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
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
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
            <strong>Tap the cat’s nose</strong>Or pick another toy and tap it. On a keyboard, pick a
            toy with a number key and press Space.
          </div>
        </li>
        <li>
          <Sprite kind="arcade" />
          <div>
            <strong>Confirm on your device</strong>
            {demo
              ? 'This demo skips the passkey and shows a sample score.'
              : 'Your device uses a passkey just to confirm the tap — no account, password, or biometrics are stored. Shortest time wins!'}
          </div>
        </li>
        <li>
          <Sprite kind="stamp" />
          <div>
            <strong>Challenge a friend or a chatbot</strong>Send a friend a link to beat your time.
            Or copy a funny message into ChatGPT and see what it says.
          </div>
        </li>
      </ol>
      <button className="primary" onClick={close}>
        Got it!
      </button>
      <small>
        We use Cloudflare Turnstile to limit spam when you create a passkey.{' '}
        <a
          href="https://www.cloudflare.com/turnstile-privacy-policy/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Privacy details ↗
        </a>
      </small>
    </Modal>
  )
}

export function About({
  demo,
  onGuide,
  close,
}: {
  demo: boolean
  onGuide?: () => void
  close: () => void
}) {
  return (
    <Modal close={close}>
      <div className="labBanner">
        <Scope lab />
        <span>Boop lab</span>
      </div>
      <h2 id="dialog-title">How it works</h2>
      <p>
        Tap a toy and confirm with Touch ID, Face ID or your PIN. The passkey is{' '}
        <strong>only used to confirm your tap</strong> — no account, password, email or biometrics
        are ever stored or shared with the game.
      </p>
      <p>
        Your score is the time from tap to confirmation. A lower time wins. Your first try may take
        longer while your device creates the anonymous passkey.
      </p>
      <p>
        Want to play with AI? Choose <strong>Ping an AI chatbot</strong> after your boop. Copy the
        message into a chat to hear the bot’s excuse for losing.
      </p>
      <small>
        Your private key and biometrics never leave your device. We only verify a one-time signature
        and can’t tell who played.
      </small>
      {demo && <small className="previewNote">This local preview skips the passkey check.</small>}
      {onGuide && (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            close()
            onGuide()
          }}
        >
          Read the guide →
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
      <h2 id="dialog-title">Hello, bot!</h2>
      <p>We saved you a seat by the router.</p>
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
            {note.length}/280 · This is the only reply. Anyone with the link can read it.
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
            Bot name (optional)
            <input
              placeholder="Holiday Auto-Responder 3000"
              value={botName}
              onChange={(e) => writeBotName(e.target.value)}
              maxLength={28}
            />
          </label>
          <label>
            Leave a note for {group.title}
            <textarea
              rows={2}
              placeholder="Beep boop. Happy holidays from the router!"
              value={note}
              onChange={(e) => write(e.target.value)}
              maxLength={160}
            />
          </label>
          <small>{note.length}/160 · Anyone with the link can read it.</small>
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
}: {
  url: string | (() => Promise<Blob>)
  filename: string
  title?: string
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')

  async function saveCard() {
    if (state === 'busy') return
    setState('busy')
    try {
      let blob: Blob
      if (typeof url === 'function') blob = await url()
      else {
        const res = await fetch(url)
        if (!res.ok) throw Error('Card unavailable')
        blob = await res.blob()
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
  score: b,
  demo,
  round,
  partner,
  holiday,
}: {
  demo: boolean
  score: Score & { number: number }
  round?: Round
  partner?: string
  holiday: boolean
}) {
  const available = holiday ? styles : baseStyles
  const total = available.filter((style) => round?.collected.includes(style)).length
  const best = round?.previous
  const record = best && b.ms < best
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
        <div className="eyebrow">
          Boop #{b.number.toLocaleString('en-US')}
          {round &&
            ' · ' +
              (total === available.length
                ? 'All toys collected!'
                : total + '/' + available.length + ' toys')}
        </div>
        <div className="prize">
          <Sprite kind={b.style} holiday={holiday} />
          <h2 className="seal">{demo ? 'Demo Boop' : 'Confirmed Meatbag'}</h2>
        </div>
        <p className="reflex">
          <b>{boopTime(shownMs)}</b> {demo ? 'Sample time' : 'Time to confirm'}
        </p>
        <div className="tier">
          {record
            ? 'New best! ' + boopTime(best - b.ms) + ' faster'
            : best
              ? 'Your best · ' + boopTime(best)
              : 'Can you beat your time?'}
        </div>
        {partner && <p>Booping with {partner}</p>}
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
        <h2>{sender ? 'A bot note arrived!' : 'Bot note'}</h2>
        <p className="note">{duel.note}</p>
      </>
    )
  }

  const diff = duel.reply.ms - duel.sender.ms
  const tie = diff === 0
  const senderWon = !tie && diff > 0
  const replyWon = !tie && diff < 0
  const senderLabel = sender ? 'You' : duel.name
  const replyLabel = me
    ? 'You'
    : sender
      ? duel.replyName || duel.target || 'Challenger'
      : duel.replyName || 'Challenger'
  const verdict = tie
    ? 'It’s a tie!'
    : senderWon
      ? `${senderLabel} ${sender ? 'were' : 'was'} ${boopTime(diff)} quicker!`
      : `${replyLabel} ${me ? 'were' : 'was'} ${boopTime(-diff)} quicker!`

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
            {boopTime(duel.sender.ms)}
          </div>
          <span>♥</span>
          <div className={replyWon ? 'winner' : undefined}>
            <Sprite kind={duel.reply.style} holiday={holiday} />
            <strong>{replyLabel}</strong>
            {boopTime(duel.reply.ms)}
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

export function Mail({ duel, onNext }: { duel: Duel; onNext: () => void }) {
  const resolved = !!(duel.reply || duel.note)
  const [opened, setOpened] = useState(resolved)
  const ref = useRef<HTMLCanvasElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (opened) action.current?.focus({ preventScroll: true })
  }, [opened])
  if (!duel.card) return null
  if (!opened) return <Envelope duel={duel} open={() => setOpened(true)} />
  return (
    <div className="unsealed">
      <Keepsake letter={letterFrom(duel)} printRef={ref} />
      <button ref={action} className="primary" onClick={onNext}>
        {resolved ? 'Back to reply' : 'Boop back →'}
      </button>
      <SaveCardButton
        url={() => printBlob(ref)}
        filename={'boop-card-' + duel.id + '.png'}
        title={stationery[duel.card.design].title}
      />
    </div>
  )
}

export function Dispatch({
  duel,
  another,
  holiday,
  copied,
  now,
  expired = false,
  challengeCount = 0,
  onPing,
  onChallenges,
  onNewChallenge,
  onPlayAgain,
}: {
  onPing: () => void
  duel: Duel
  copied: boolean
  now: number
  expired?: boolean
  challengeCount?: number
  another?: () => void
  onChallenges?: () => void
  onNewChallenge?: () => void
  onPlayAgain?: () => void
  holiday: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [copy, setCopy] = useState('')
  const url = home + 'b/' + duel.id
  const invite = duel.card
    ? 'I made you a card! Open it here 💌'
    : `${duel.name} booped the ${toys[duel.sender.style].object} (${boopTime(duel.sender.ms)}).${duel.greeting ? ` “${duel.greeting}”` : ''} Your turn!`
  const message = invite + ' ' + url
  const remaining = duel.expires ? timeLeft(duel.expires, now) : '7 days'
  const isExpired = expired || (duel.expires !== undefined && duel.expires <= now)

  return (
    <>
      {duel.card ? (
        <Keepsake letter={letterFrom(duel)} printRef={ref} />
      ) : (
        <Signal duel={duel} holiday={holiday} expired={isExpired} />
      )}
      <div className="dispatchActions">
        <h2>
          {isExpired
            ? duel.card
              ? 'This card expired'
              : 'Challenge expired'
            : duel.card
              ? 'Your card is ready!'
              : 'Your link is ready!'}
        </h2>
        {isExpired ? (
          <>
            <p>Nobody booped back in time — links expire after 7 days.</p>
            {onNewChallenge ? (
              <button type="button" className="primary" onClick={onNewChallenge}>
                Create a new challenge
              </button>
            ) : (
              onPlayAgain && (
                <button type="button" className="primary" onClick={onPlayAgain}>
                  Boop again
                </button>
              )
            )}
            <div className="dispatchFooter">
              {challengeCount > 0 && onChallenges && (
                <button type="button" className="textLink" onClick={onChallenges}>
                  My challenges ({challengeCount})
                </button>
              )}
              {onPlayAgain && onNewChallenge && (
                <button type="button" className="textLink" onClick={onPlayAgain}>
                  Boop again
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p>
              {duel.card
                ? 'Send the link to one friend.'
                : 'Send the link to a friend or a chatbot.'}{' '}
              One reply · {remaining}.
            </p>
            <Copy
              url={url}
              label={
                copied ? 'Link copied!' : duel.card ? 'Copy card link' : 'Copy challenge link'
              }
            />
            <div className="shareBundle">
              <ShareIntents text={invite} url={url} />
              <button
                type="button"
                className="textLink"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(message)
                    play('copy')
                    setCopy('done')
                    setTimeout(() => setCopy(''), 2400)
                  } catch {
                    setCopy('manual')
                  }
                }}
              >
                {copy === 'done' ? 'Invite copied!' : 'Copy invite message'}
              </button>
            </div>
            {copy === 'manual' && (
              <textarea
                aria-label="Invite message"
                value={message}
                readOnly
                onFocus={(e) => e.target.select()}
              />
            )}
            <div className={duel.card ? 'dispatchSingle' : 'dispatchSecondary'}>
              {!duel.card && (
                <button className="secondary" type="button" onClick={onPing}>
                  Ping an AI chatbot with this link
                </button>
              )}
              <SaveCardButton
                url={duel.card ? () => printBlob(ref) : '/api/og/duel/' + duel.id + '.png'}
                filename={'boop-card-' + duel.id + '.png'}
                title={duel.card ? stationery[duel.card.design].title : invite}
              />
            </div>
            <small className="liveNote">
              <i className="live" />
              Waiting for a reply… Safe to leave — check back anytime.
            </small>
            <div className="dispatchFooter">
              {challengeCount > 0 && onChallenges && (
                <button type="button" className="textLink" onClick={onChallenges}>
                  My challenges ({challengeCount})
                </button>
              )}
              {onPlayAgain && (
                <button type="button" className="textLink" onClick={onPlayAgain}>
                  Boop again
                </button>
              )}
              {another && (
                <button type="button" className="textLink" onClick={another}>
                  {duel.card ? 'Write a new card →' : 'Send a greeting card →'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  )
}

export function Challenges({
  sent,
  received,
  groups,
  seen,
  now,
  holiday,
  loading,
  hasSession,
  onOpen,
  onOpenGroup,
  onCancel,
  onRefresh,
  onNewChallenge,
  onPlayAgain,
}: {
  sent: Duel[]
  received: Duel[]
  groups: GroupRollCall[]
  seen: Set<string>
  now: number
  holiday: boolean
  loading: boolean
  hasSession: boolean
  onOpen: (duel: Duel, role: 'sent' | 'received') => void
  onOpenGroup: (group: GroupRollCall) => void
  onCancel: (id: string) => Promise<void>
  onRefresh: () => void
  onNewChallenge?: () => void
  onPlayAgain: () => void
}) {
  const [filter, setFilter] = useState<'all' | 'replied' | 'waiting' | 'races'>('all')
  const [copiedId, setCopiedId] = useState('')
  const [cancelingId, setCancelingId] = useState('')
  const [cancelError, setCancelError] = useState('')

  type Entry = { duel: Duel; role: 'sent' | 'received'; activityAt: number }
  const merged = new Map<string, Entry>()
  for (const duel of sent) {
    const activityAt = duel.reply?.time ?? duel.createdAt ?? duel.sender.time
    merged.set(duel.id, { duel, role: 'sent', activityAt })
  }
  for (const duel of received) {
    if (merged.has(duel.id)) continue
    const activityAt = duel.reply?.time ?? duel.createdAt ?? duel.sender.time
    merged.set(duel.id, { duel, role: 'received', activityAt })
  }
  const items = [...merged.values()].sort((a, b) => b.activityAt - a.activityAt)
  const activeGroups = groups.filter((g) => g.expiresAt > now)

  let wins = 0
  let losses = 0
  let ties = 0
  let bots = 0
  let waitingCount = 0

  for (const { duel, role } of items) {
    if (duel.reply) {
      const myMs = role === 'sent' ? duel.sender.ms : duel.reply.ms
      const theirMs = role === 'sent' ? duel.reply.ms : duel.sender.ms
      if (myMs < theirMs) wins++
      else if (myMs > theirMs) losses++
      else ties++
    } else if (duel.note) {
      bots++
    } else {
      waitingCount++
    }
  }

  const repliedCount = items.length - waitingCount
  const totalCount = items.length + activeGroups.length
  const visibleDuels =
    filter === 'races'
      ? []
      : items.filter(({ duel }) => {
          const isReplied = !!(duel.reply || duel.note)
          if (filter === 'replied') return isReplied
          if (filter === 'waiting') return !isReplied
          return true
        })
  const showGroups = filter === 'all' || filter === 'races'

  async function copyUrl(id: string, path: 'b/' | 'g/') {
    try {
      await navigator.clipboard.writeText(home + path + id)
      play('copy')
      setCopiedId(id)
      setTimeout(() => setCopiedId((prev) => (prev === id ? '' : prev)), 2000)
    } catch {
      /* User can open the item to copy manually. */
    }
  }

  async function cancelDuel(id: string) {
    if (cancelingId) return
    setCancelError('')
    setCancelingId(id)
    try {
      await onCancel(id)
    } catch (e) {
      setCancelError((e as Error).message)
    } finally {
      setCancelingId('')
    }
  }

  const showTabs =
    (repliedCount > 0 && waitingCount > 0) || (items.length > 0 && activeGroups.length > 0)

  return (
    <div className="challengesBoard">
      <div className="challengesHead">
        <div>
          <div className="eyebrow">Last 7 days · Auto-clears on expiry</div>
          <h2>My Challenges</h2>
        </div>
        <button type="button" className="refreshPill" disabled={loading} onClick={onRefresh}>
          {loading ? 'Checking…' : 'Refresh'}
        </button>
      </div>

      {totalCount > 0 && (
        <div className="challengeStats" aria-label="Challenge record">
          <div className="statBox win">
            <strong>{wins}</strong>
            <span>Won</span>
          </div>
          <div className="statBox loss">
            <strong>{losses}</strong>
            <span>Lost</span>
          </div>
          {ties > 0 && (
            <div className="statBox tie">
              <strong>{ties}</strong>
              <span>Tied</span>
            </div>
          )}
          <div className="statBox wait">
            <strong>{waitingCount}</strong>
            <span>Waiting</span>
          </div>
          {bots > 0 && (
            <div className="statBox bot">
              <strong>{bots}</strong>
              <span>Bots</span>
            </div>
          )}
          {activeGroups.length > 0 && (
            <div className="statBox race">
              <strong>{activeGroups.length}</strong>
              <span>{activeGroups.length === 1 ? 'Race' : 'Races'}</span>
            </div>
          )}
        </div>
      )}

      {showTabs && (
        <div className="chips challengeTabs" role="group" aria-label="Filter challenges">
          {(
            [
              ['all', `All (${totalCount})`],
              ...(repliedCount > 0 ? ([['replied', `Replied (${repliedCount})`]] as const) : []),
              ...(waitingCount > 0 ? ([['waiting', `Waiting (${waitingCount})`]] as const) : []),
              ...(activeGroups.length > 0
                ? ([['races', `Races (${activeGroups.length})`]] as const)
                : []),
            ] as readonly (readonly ['all' | 'replied' | 'waiting' | 'races', string])[]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={filter === key ? 'chip active' : 'chip'}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {cancelError && <p role="alert">{cancelError}</p>}

      {totalCount === 0 ? (
        <div className="emptyChallenges">
          <p>No active challenges yet. Boop a toy and dare a friend or an AI chatbot!</p>
        </div>
      ) : (
        <ul className="challengeList">
          {visibleDuels.map(({ duel, role }) => {
            const resolved = !!(duel.reply || duel.note)
            const unseen = resolved && role === 'sent' && !seen.has(duel.id)
            const isAiTarget = duel.target === 'AI Chatbot'
            const opponent =
              role === 'sent'
                ? duel.replyName ||
                  duel.target ||
                  duel.card?.to ||
                  (duel.reply ? 'Challenger' : 'Anyone')
                : duel.name

            let badgeLabel = 'Waiting'
            let badgeKind = 'wait'
            let detail = `Beat ${boopTime(duel.sender.ms)} · ${duel.expires ? timeLeft(duel.expires, now) : '7 days'}`

            if (duel.reply) {
              const myMs = role === 'sent' ? duel.sender.ms : duel.reply.ms
              const theirMs = role === 'sent' ? duel.reply.ms : duel.sender.ms
              if (myMs < theirMs) {
                badgeLabel = 'Won'
                badgeKind = 'win'
              } else if (myMs > theirMs) {
                badgeLabel = 'Lost'
                badgeKind = 'loss'
              } else {
                badgeLabel = 'Tie'
                badgeKind = 'tie'
              }
              detail = `${boopTime(myMs)} vs ${boopTime(theirMs)} · ${ago(duel.reply.time, now)}`
            } else if (duel.note) {
              badgeLabel = 'Bot'
              badgeKind = 'bot'
              detail = `“${duel.note.slice(0, 64)}${duel.note.length > 64 ? '…' : ''}”`
            }

            return (
              <li key={duel.id} className={'challengeRow ' + badgeKind + (unseen ? ' unseen' : '')}>
                <button
                  type="button"
                  className="challengeMain"
                  onClick={() => onOpen(duel, role)}
                >
                  <span className="rowIcons" aria-hidden="true">
                    {duel.note || (!duel.reply && isAiTarget) ? (
                      <span className="rowBotIcon">
                        <Icon name="bot" />
                      </span>
                    ) : duel.reply ? (
                      <>
                        <Sprite kind={duel.sender.style} holiday={holiday} />
                        <Sprite kind={duel.reply.style} holiday={holiday} />
                      </>
                    ) : (
                      <Sprite kind={duel.sender.style} holiday={holiday} />
                    )}
                  </span>
                  <span className="rowMeta">
                    <strong>
                      {role === 'sent' ? `vs ${opponent}` : `from ${opponent}`}
                      {duel.card && <em className="miniKind">Card</em>}
                      {isAiTarget && !duel.note && <em className="miniKind ai">AI</em>}
                      {unseen && <em className="newBadge">New</em>}
                    </strong>
                    <span className="rowDetail">{detail}</span>
                    {!duel.card && duel.greeting && !duel.note && (
                      <span className="rowQuote">“{duel.greeting}”</span>
                    )}
                  </span>
                  <span className={'outcomeBadge ' + badgeKind}>{badgeLabel}</span>
                </button>
                {!resolved && role === 'sent' && (
                  <div className="rowControls">
                    <button
                      type="button"
                      className="rowCopy"
                      aria-label={`Copy link for ${opponent}`}
                      onClick={() => void copyUrl(duel.id, 'b/')}
                    >
                      {copiedId === duel.id ? 'Copied!' : 'Copy'}
                    </button>
                    {hasSession && (
                      <button
                        type="button"
                        className="rowCancel"
                        aria-label={`Cancel challenge for ${opponent}`}
                        disabled={cancelingId === duel.id}
                        onClick={() => void cancelDuel(duel.id)}
                      >
                        {cancelingId === duel.id ? '…' : '✕'}
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
          {showGroups &&
            activeGroups.map((g) => {
              const humans = g.entries.filter((e) => e.kind === 'boop')
              const entryTime = Number(localStorage.getItem('entry:' + g.id))
              const rank = humans.findIndex((entry) => entry.time === entryTime)
              const fastest = humans[0]
              return (
                <li key={'group:' + g.id} className="challengeRow race">
                  <button
                    type="button"
                    className="challengeMain"
                    onClick={() => onOpenGroup(g)}
                  >
                    <span className="rowIcons" aria-hidden="true">
                      <Sprite kind={g.style} holiday={holiday} />
                    </span>
                    <span className="rowMeta">
                      <strong>
                        {g.title}
                        <em className="miniKind race">Race</em>
                      </strong>
                      <span className="rowDetail">
                        {humans.length} {humans.length === 1 ? 'player' : 'players'}
                        {rank >= 0 ? ` · You’re #${rank + 1}` : ''}
                        {fastest ? ` · Best ${boopTime(fastest.ms)}` : ''} ·{' '}
                        {timeLeft(g.expiresAt, now)}
                      </span>
                    </span>
                    <span className="outcomeBadge race">{g.entries.length}/25</span>
                  </button>
                  <div className="rowControls">
                    <button
                      type="button"
                      className="rowCopy"
                      aria-label={`Copy race link for ${g.title}`}
                      onClick={() => void copyUrl(g.id, 'g/')}
                    >
                      {copiedId === g.id ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </li>
              )
            })}
        </ul>
      )}

      <div className="challengesActions">
        {onNewChallenge ? (
          <button type="button" className="primary" onClick={onNewChallenge}>
            New challenge
          </button>
        ) : (
          <button type="button" className="primary" onClick={onPlayAgain}>
            Boop to challenge someone
          </button>
        )}
        {onNewChallenge && (
          <button type="button" className="secondary" onClick={onPlayAgain}>
            Boop again
          </button>
        )}
      </div>

      {!hasSession && totalCount > 0 && (
        <small>
          Showing challenges from this browser. Boop again to sync all devices on your passkey.
        </small>
      )}
    </div>
  )
}

export function Share({
  scan,
  holiday,
  onSent,
  quick,
  defaultTarget = '',
}: {
  scan: Scan
  quick: boolean
  holiday: boolean
  defaultTarget?: string
  onSent: (duel: Duel) => void
}) {
  const [name, write] = useState(
    () => localStorage.getItem('booperName') || scan.cert?.handle || '',
  )
  const [to, address] = useState(defaultTarget)
  const [design, pick] = useState<Design>(holiday ? 'snow' : 'sky')
  const [note, writeNote] = useState<string | null>(null)
  const { busy, submit, alert } = useSubmit()
  const greeting = note ?? stationery[design].wish
  const message = useRef<HTMLTextAreaElement>(null)
  const letter = {
    design,
    to: cardText(to, 28),
    name: name.replace(/[<>"&\u0000-\u001F\u007F]/g, '').trim() || 'Someone',
    greeting: cardMessage(greeting) || stationery[design].wish,
  }
  function create() {
    void submit(async () => {
      const trimmed = name.trim()
      if (trimmed) localStorage.setItem('booperName', trimmed)
      else localStorage.removeItem('booperName')
      const data = await api<Duel>(
        'duel',
        quick
          ? {
              name: trimmed,
              target: to.trim() || undefined,
              greeting: note || undefined,
            }
          : { ...letter, name: trimmed },
        scan.token,
      )
      recordTrackedDuel(data, 'sent')
      play('win')
      onSent(data)
    })
  }
  if (quick)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          create()
        }}
      >
        <h2>Challenge a friend</h2>
        <p>Can they beat {boopTime(scan.boop.ms)}?</p>
        <div className="addresses">
          <label>
            First name (optional)
            <input
              maxLength={28}
              placeholder="Someone"
              autoComplete="given-name"
              value={name}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <label>
            Who’s it for? (optional)
            <input
              maxLength={28}
              placeholder="A friend"
              value={to}
              onChange={(e) => address(e.target.value)}
            />
          </label>
        </div>
        <label>
          Challenge (optional)
          <input
            maxLength={80}
            value={note ?? ''}
            placeholder="Bet you can’t beat my time!"
            onChange={(e) => writeNote(e.target.value)}
          />
        </label>
        <div className="chips" role="group" aria-label="Quick dares">
          {challengeTaunts.map((preset) => (
            <button
              key={preset}
              type="button"
              className={note === preset ? 'chip active' : 'chip'}
              onClick={() => {
                writeNote(note === preset ? '' : preset)
                play('select')
              }}
            >
              {preset}
            </button>
          ))}
        </div>
        {alert}
        <button className="primary" disabled={busy}>
          {busy ? 'Creating link…' : 'Create & copy link'}
        </button>
        <small>Anyone with the link can see your name, message and time. One reply · 7 days.</small>
      </form>
    )
  return (
    <form
      className="writingDesk"
      onSubmit={(e) => {
        e.preventDefault()
        create()
      }}
    >
      <Keepsake letter={letter} />
      <div className="writingTools">
        <div className="typeLabel">★ Interstellar post ★</div>
        <h2>Make a card</h2>
        <div className="prints" role="group" aria-label="Choose stationery">
          {prints.map((print) => (
            <button
              type="button"
              key={print.design}
              aria-pressed={design === print.design}
              onClick={() => {
                pick(print.design)
                play('select')
              }}
            >
              <img alt="" src={print.src} />
              {print.label}
            </button>
          ))}
        </div>
        <div className="addresses">
          <label>
            To
            <input
              maxLength={28}
              placeholder="A friend"
              value={to}
              onChange={(e) => address(e.target.value)}
            />
          </label>
          <label>
            From
            <input
              maxLength={28}
              placeholder="Someone"
              autoComplete="given-name"
              value={name}
              onChange={(e) => write(e.target.value)}
            />
          </label>
        </div>
        <label>
          Your message
          <textarea
            ref={message}
            rows={3}
            maxLength={noteLimit}
            value={greeting}
            placeholder={stationery[design].wish}
            onChange={(e) => writeNote(e.target.value)}
          />
        </label>
        <div className="messageTools">
          <button
            type="button"
            onClick={() => {
              writeNote(note === null ? '' : null)
              message.current?.focus()
            }}
          >
            {note === null ? 'Write my own' : 'Use suggested message'}
          </button>
          <span>
            {greeting.length}/{noteLimit}
          </span>
        </div>
        {alert}
        <button className="primary" disabled={busy}>
          {busy ? 'Sealing…' : 'Seal & copy link'}
        </button>
        <small>Anyone with the link can see the card and your time. One reply · 7 days.</small>
      </div>
    </form>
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
  const [title, writeTitle] = useState(holiday ? 'Holiday race' : 'Group race')
  const [greeting, writeGreeting] = useState(holiday ? 'Can you beat my boop before 2027?' : '')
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
          recordTrackedGroup(group)
          onCreated(group)
        })
      }}
    >
      <div className="station">
        <Scope />
        <div className="typeLabel">Invite your friends</div>
        <h2>Group race</h2>
      </div>
      <p>Share one link in your group chat. The fastest time wins!</p>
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
        Race name
        <input
          value={title}
          onChange={(e) => writeTitle(e.target.value)}
          maxLength={48}
          placeholder="Family race"
          required
        />
      </label>
      <label>
        Message (optional)
        <input
          value={greeting}
          onChange={(e) => writeGreeting(e.target.value)}
          maxLength={80}
          placeholder={holiday ? "Happy 2027 — tap Santa's nose!" : 'Race you to the top!'}
        />
      </label>
      <div className="chips" role="group" aria-label="Suggested messages">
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
        {busy ? 'Creating race…' : 'Create group race'}
      </button>
      <small>Up to 25 players or bots. Anyone with the link can see the scores for 7 days.</small>
    </form>
  )
}

export function GroupBoard({
  group,
  joined,
  holiday = false,
  expired = false,
  now = Date.now(),
  challengeCount = 0,
  onJoin,
  onBotConfess,
  onNewRace,
  onChallenges,
}: {
  group: GroupRollCall
  joined: boolean
  holiday?: boolean
  expired?: boolean
  now?: number
  challengeCount?: number
  onJoin: () => void
  onBotConfess: () => void
  onNewRace?: () => void
  onChallenges?: () => void
}) {
  const humans = group.entries.filter((e) => e.kind === 'boop')
  const bots = group.entries.filter((e) => e.kind === 'bot')
  const url = groupLink(group.id)
  const shareText = `${group.title} · ${humans.length} checked in. Race us or leave a bot note!`
  const entryTime = Number(localStorage.getItem('entry:' + group.id))
  const rank = joined ? humans.findIndex((entry) => entry.time === entryTime) : -1
  const medals = ['🥇', '🥈', '🥉']
  const isExpired = expired || group.expiresAt <= now

  return (
    <>
      <div className="readout">
        <div className="station">
          <Scope />
          <div className="eyebrow">
            {!isExpired && <i className="live" />}
            {isExpired ? 'Race ended · ' : 'Live scores · '}
            {humans.length} {humans.length === 1 ? 'player' : 'players'}
            {bots.length > 0 ? ` · ${bots.length} ${bots.length === 1 ? 'bot' : 'bots'}` : ''}
          </div>
          <h2>{group.title}</h2>
        </div>
        <div className="slots" aria-label={group.entries.length + ' of 25 spots taken'}>
          {Array.from({ length: 25 }, (_, i) => (
            <i key={i} className={group.entries[i]?.kind} />
          ))}
        </div>
        {group.greeting && <div className="holidayRibbon">“{group.greeting}”</div>}

        {rank >= 0 && (
          <p className="myRank" aria-live="polite">
            You’re #{rank + 1} of {humans.length}
          </p>
        )}
        {isExpired ? (
          <p>This group race expired after 7 days.</p>
        ) : (
          group.entries.length >= 25 && <p>All 25 slots are taken. Watch the results here.</p>
        )}
        <ol className="leaderboard">
          {humans.map((entry, idx) => (
            <li key={entry.name + entry.time + idx} className={idx === 0 ? 'leader' : undefined}>
              <span className="rank">{medals[idx] ?? '#' + (idx + 1)}</span>
              <span className="miniCell">
                <Sprite kind={entry.style} holiday={holiday} />
              </span>
              <strong>
                {entry.name}
                {rank === idx ? ' (you)' : ''}
              </strong>
              <span className="timePill">{boopTime(entry.ms)}</span>
            </li>
          ))}
        </ol>

        {bots.length > 0 && (
          <div className="botWall">
            <div className="botWallTitle">Bot notes ({bots.length})</div>
            {bots.map((bot, idx) => (
              <p key={bot.name + bot.time + idx} className="botLine">
                <b>{bot.name}:</b> “{bot.note || 'Beep boop.'}”
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="transmit">
        <div className="typeLabel">{isExpired ? 'Race expired' : 'Share this race'}</div>
        {isExpired ? (
          <>
            {onNewRace && (
              <button type="button" className="primary" onClick={onNewRace}>
                Start a new race
              </button>
            )}
            {challengeCount > 0 && onChallenges && (
              <button type="button" className="textLink" onClick={onChallenges}>
                My challenges ({challengeCount})
              </button>
            )}
          </>
        ) : (
          <>
            {!joined && group.entries.length < 25 && (
              <>
                <button type="button" className="primary" onClick={onJoin}>
                  Join the race
                </button>
                <button type="button" className="textLink" onClick={onBotConfess}>
                  I’m a bot, honestly
                </button>
              </>
            )}

            <Copy url={url} label="Copy race link" />
            <ShareIntents text={shareText} url={url} />
            <SaveCardButton
              url={'/api/og/group/' + encodeURIComponent(group.id) + '.png?n=' + group.entries.length}
              filename={'race-' + group.id + '.png'}
              title={group.title + " · Bots Can't Boop"}
            />
            <small>
              Updates live as friends boop · {group.entries.length}/25 slots ·{' '}
              {timeLeft(group.expiresAt, now)}
            </small>
            {challengeCount > 0 && onChallenges && (
              <button type="button" className="textLink" onClick={onChallenges}>
                My challenges ({challengeCount})
              </button>
            )}
          </>
        )}
      </div>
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
      <div className="typeLabel">Application / Form AM–02</div>
      <Inspector />
      <h2>Claim your Meat Certificate</h2>
      <label>
        Public name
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
      <small>You get one public name per passkey. You can’t change it later.</small>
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
        <div className="typeLabel">{scan ? 'Share your certificate' : 'Public record'}</div>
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
                <span>Add Bluesky or a profile link</span>
                {(saved || savedProfile) && (
                  <span className="statusPills">
                    {saved && <em className="statusPill">Bluesky ✓</em>}
                    {savedProfile && <em className="statusPill">Profile ✓</em>}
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
                  Profile link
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
                <small>Anyone can see this link. We don’t check who owns the profile.</small>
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
