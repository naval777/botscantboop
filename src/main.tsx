import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource-variable/fredoka/index.css'
import '@fontsource-variable/dm-sans/index.css'
import './styles.css'
import { Sky } from './Sky'
import { Burst, Probe, Sprite, Icon } from './Art'
import { toys, styles, type Style, type Duel, type Certificate } from './shared'
import {
  api,
  ago,
  seconds,
  boop,
  duelId,
  home,
  publicHandle,
  partner,
  play,
  prepareCheck,
  type Scan,
  type Stats,
} from './game'
import { Bot, Help, About, Result, Share, Claim, Mutual, Trophy, Waiting } from './Panels'

function Title() {
  return (
    <h1 aria-label="Bots Can't Boop">
      <i />
      <span data-title="Bots Can't ">Bots Can't </span>
      <span className="yellow" data-title="Boop">
        Boop
      </span>
      <i />
    </h1>
  )
}
const quips = [
  'Is that... meat?',
  'Looks squishy.',
  'Any sign of life?',
  'It has fingers!',
  'A wild human?',
  'Check for Wi-Fi.',
  'Suspiciously warm.',
  'Do we poke it?',
]
type Screen =
  'game' | 'result' | 'share' | 'claim' | 'certificate' | 'mutual' | 'loading' | 'missing' | 'waiting'
const finished = (d?: Duel) => !!(d?.reply || d?.note)
function App() {
  const [screen, go] = useState<Screen>(duelId || publicHandle || partner ? 'loading' : 'game')
  const [style, pick] = useState<Style>('cat')
  const [sound, setSound] = useState(!localStorage.getItem('mute'))
  const [modal, open] = useState<'help' | 'about' | 'bot' | null>(null)
  const [stats, update] = useState<Stats>()
  const [now, tick] = useState(Date.now())
  const [line, change] = useState(0)
  const [scan, record] = useState<Scan>()
  const [busy, scanning] = useState(false)
  const [error, report] = useState('')
  const [sent, send] = useState<Duel>()
  const [incoming, receive] = useState<Duel>()
  const [cert, show] = useState<Certificate>()
  const [pair, match] = useState<Duel>()
  const started = useRef(performance.now())
  const panel = useRef<HTMLElement>(null)
  const inGame = screen === 'game'
  const invited = !!incoming && !finished(incoming)
  const withName = invited ? incoming.name : partner
  const text = busy ? 'Scanning…' : invited ? 'Another one?!' : quips[line % quips.length]

  useEffect(() => {
    const clock = setInterval(() => tick(Date.now()), 1000)
    const chatter = setInterval(() => change((n) => n + 1), 5800)
    const refresh = () =>
      api<Stats>('stats')
        .then((data) => {
          update(data)
          if (data.siteKey && !publicHandle) prepareCheck(data.siteKey)
        })
        .catch(() => {})
    refresh()
    const timer = setInterval(refresh, 12000)
    async function load() {
      try {
        if (duelId) {
          const duel = await api<Duel>('duel/' + duelId)
          const mine = Number(localStorage.getItem('sent:' + duel.id)) > Date.now()
          if (mine) send(duel)
          else receive(duel)
          if (finished(duel)) {
            match(duel)
            go('mutual')
            return
          }
          if (mine) {
            go('waiting')
            return
          }
          pick(duel.sender.style)
        } else if (publicHandle || partner) {
          const data = await api<Certificate>('cert/' + encodeURIComponent(publicHandle || partner!))
          show(data)
          if (publicHandle) {
            go('certificate')
            return
          }
          pick(data.style)
        }
        started.current = performance.now()
        go('game')
      } catch (e) {
        report((e as Error).message)
        go('missing')
      }
    }
    void load()
    return () => {
      clearInterval(timer)
      clearInterval(chatter)
      clearInterval(clock)
    }
  }, [])

  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    if (screen !== 'game') window.scrollTo(0, 0)
  }, [screen])
  // Keep the sender's link alive while they explore their certificate.
  useEffect(() => {
    if (!sent || finished(sent)) return
    let disposed = false
    const timer = setInterval(async () => {
      try {
        const duel = await api<Duel>('duel/' + sent.id)
        if (disposed || !finished(duel)) return
        send(duel)
        match(duel)
        // Don't discard a handle or DID the player is typing.
        go((current) => (['certificate', 'claim'].includes(current) ? current : 'mutual'))
        play(duel.note ? 'bot' : 'pair')
      } catch {
        /* A transient disconnect can recover on the next poll. */
      }
    }, 2000)
    return () => {
      disposed = true
      clearInterval(timer)
    }
  }, [sent])

  function choose(next: Style) {
    if (busy) return
    pick(next)
    report('')
    play('select')
  }
  async function press() {
    if (busy) return
    const ms = Math.round(performance.now() - started.current)
    scanning(true)
    report('')
    play(style)
    navigator.vibrate?.(25)
    try {
      const current = stats || (await api<Stats>('stats'))
      const [data] = await Promise.all([
        boop(style, ms, current, invited ? incoming.id : undefined),
        new Promise((r) => setTimeout(r, 560)),
      ])
      update({ ...current, count: data.boop.number })
      record(data)
      show(data.cert || undefined)
      if (invited) {
        const duel = { ...incoming, reply: data.boop }
        receive(duel)
        match(duel)
        go('mutual')
        play('pair')
      } else {
        go('result')
        play('win')
      }
    } catch (e) {
      report((e as Error).message)
    } finally {
      scanning(false)
    }
  }
  function again() {
    if (duelId || partner || publicHandle) {
      location.assign(home)
      return
    }
    started.current = performance.now()
    match(undefined)
    send(undefined)
    report('')
    record(undefined)
    go('game')
  }
  function toggle() {
    if (sound) localStorage.setItem('mute', '1')
    else localStorage.removeItem('mute')
    setSound(!sound)
    play('select')
  }
  const outgoing = !!pair && pair.id === sent?.id
  const close = () => open(null)
  return (
    <>
      <Sky />
      <header>
        <div className="ticker">
          <i /> <strong>{stats?.count.toLocaleString('en-US') ?? '…'}</strong> boops{' '}
          <span>worldwide</span>
        </div>
        <nav>
          <button
            className="tool"
            onClick={toggle}
            aria-label="Sound"
            aria-pressed={sound}
            title={sound ? 'Mute sounds' : 'Enable sounds'}
          >
            <Icon name={sound ? 'sound' : 'mute'} />
          </button>
          <button
            className="tool help"
            title="How to play"
            onClick={() => {
              open('help')
              play('select')
            }}
          >
            <Icon name="help" />
            <span>How to play</span>
          </button>
          <button
            className="tool help"
            title="How it works"
            onClick={() => {
              open('about')
              play('select')
            }}
          >
            <Icon name="code" />
            <span>How it works</span>
          </button>
        </nav>
      </header>
      <main>
        {inGame ? (
          <section className={'play' + (busy ? ' scanning' : '')}>
            <Title />
            {invited ? (
              <div className="invitation">
                <b>{withName}</b> booped the {toys[incoming.sender.style].object}{' '}
                {ago(incoming.sender.time, now)} ({seconds(incoming.sender.ms)}).
              </div>
            ) : null}
            <div className="prompt" aria-live="polite">
              {busy
                ? 'Scanning for meat…'
                : invited
                  ? 'Your turn. Boop back!'
                  : partner
                    ? 'Boop with ' + partner + '!'
                    : toys[style].prompt}
            </div>
            <div className="stage">
              <Probe side="left" text={busy || invited || line % 2 === 0 ? text : ''} />
              <Probe side="right" text={busy ? 'Wait…' : invited || line % 2 === 0 ? '' : text} />
              <button
                className="target"
                key={style}
                aria-label={toys[style].prompt}
                disabled={busy}
                onClick={press}
              >
                <Sprite kind={style} />
              </button>
              {busy && <Burst style={style} />}
            </div>
            <div className="picker" role="group" aria-label="Choose a booper">
              {styles.map((key) => (
                <button
                  key={key}
                  onClick={() => choose(key)}
                  aria-pressed={style === key}
                  disabled={busy}
                >
                  <Sprite kind={key} />
                  {toys[key].name}
                </button>
              ))}
            </div>
            {invited && (
              <small>
                {stats?.demo
                  ? 'Local preview · No passkey required.'
                  : 'Uses your device passkey. No account or biometrics shared.'}
              </small>
            )}
            {error && (
              <div className="error" role="alert">
                {error} {invited && <a href={home}>Play solo</a>}
              </div>
            )}
          </section>
        ) : (
          <section className={'outcome ' + screen} ref={panel} tabIndex={-1}>
            <Probe
              side="left"
              text={screen === 'mutual' ? 'Two?!' : screen === 'result' ? 'A meatbag?!' : ''}
            />
            <Probe side="right" text={screen === 'result' ? 'It’s warm!' : ''} />
            <div className="panel inside" key={screen}>
              {screen === 'loading' && <h2>Finding signal…</h2>}
              {screen === 'missing' && (
                <>
                  <h2>Lost in space</h2>
                  <p>{error}</p>
                </>
              )}
              {screen === 'result' && scan && <Result scan={scan} partner={partner} />}
              {screen === 'waiting' && sent && <Waiting duel={sent} />}
              {screen === 'mutual' && pair && (
                <Mutual duel={pair} sender={outgoing} me={!!scan && !outgoing} />
              )}
              {screen === 'share' && scan && <Share scan={scan} sent={sent} onSent={send} />}
              {screen === 'claim' && scan && (
                <Claim
                  scan={scan}
                  claimed={(data) => {
                    show(data)
                    go('certificate')
                    play('win')
                  }}
                />
              )}
              {screen === 'certificate' && cert && <Trophy cert={cert} scan={scan} now={now} />}
              {(screen === 'result' || screen === 'mutual') && scan && (
                <>
                  <button
                    className="primary"
                    onClick={() => {
                      if (finished(sent)) send(undefined)
                      go('share')
                    }}
                  >
                    {sent && !finished(sent) ? 'View challenge link' : 'I booped. Your turn!'}
                  </button>
                  <button className="secondary" onClick={() => go(cert ? 'certificate' : 'claim')}>
                    {cert ? 'View my Meat Certificate' : 'Claim my Meat Certificate'}
                  </button>
                </>
              )}
              {screen !== 'loading' &&
                (scan && !['result', 'mutual'].includes(screen) ? (
                  <button className="textLink" onClick={() => go(pair ? 'mutual' : 'result')}>
                    {pair && outgoing ? 'View challenge reply' : '← Back to results'}
                  </button>
                ) : (
                  <button className="textLink" onClick={again}>
                    {scan ? 'Boop again' : 'Play solo'}
                  </button>
                ))}
            </div>
          </section>
        )}
      </main>
      <footer>
        {inGame ? (
          <button
            onClick={() => {
              open('bot')
              play('bot')
            }}
            disabled={busy}
          >
            <Icon name="bot" />
            I'm a bot, honestly
          </button>
        ) : (
          <a href={home}>Bots Can't Boop</a>
        )}
      </footer>
      {modal === 'about' && <About demo={!!stats?.demo} close={close} />}
      {modal === 'help' && <Help demo={!!stats?.demo} close={close} />}
      {modal === 'bot' && (
        <Bot
          incoming={invited ? incoming : undefined}
          close={close}
          done={() => {
            close()
            location.reload()
          }}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
