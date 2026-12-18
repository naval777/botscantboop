import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource-variable/fredoka/index.css'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/caveat'
import '@fontsource-variable/fraunces'
import '@fontsource/space-mono/latin-700.css'
import './styles.css'
import './scenes.css'
import './department.css'
import { DepartmentHeader, Registry } from './Department'
import { Postage } from './Scenes'
import { Sky } from './Sky'
import { Burst, Confetti, Probe, Sprite, Icon } from './Art'
import {
  baseStyles,
  isNewYearPhase,
  styles,
  toys,
  type Certificate,
  type Duel,
  type GroupRollCall,
  type Style,
} from './shared'
import {
  api,
  ago,
  boop,
  clearSessionToken,
  duelId,
  getInitialHolidayMode,
  groupId,
  home,
  isGuidePath,
  isRegistry,
  loadSessionToken,
  partner,
  play,
  prepareCheck,
  publicHandle,
  seconds,
  type Scan,
  type Stats,
} from './game'
import {
  About,
  Bot,
  Claim,
  GroupBoard,
  GroupCreate,
  Help,
  Mutual,
  Result,
  Share,
  Trophy,
  Waiting,
} from './Panels'
import { Guide } from './Guide'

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
const holidayQuips = [
  'Lights on dead trees?!',
  'Zero AI slop detected.',
  'Is that... Santa?!',
  'Out of office? Cozy.',
  'Surviving into 2027?',
  'Real fingers! Festive!',
  'Warm cocoa detected.',
  'Ho-ho-hold still!',
]
type Screen =
  | 'registry'
  | 'game'
  | 'result'
  | 'share'
  | 'groupCreate'
  | 'group'
  | 'claim'
  | 'certificate'
  | 'mutual'
  | 'guide'
  | 'loading'
  | 'missing'
  | 'waiting'
const finished = (d?: Duel) => !!(d?.reply || d?.note)

function App() {
  const [screen, go] = useState<Screen>(
    isRegistry
      ? 'registry'
      : isGuidePath
        ? 'guide'
        : duelId || groupId || publicHandle || partner
          ? 'loading'
          : 'game',
  )
  const [holiday, setHoliday] = useState<boolean>(getInitialHolidayMode)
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
  const [group, setGroup] = useState<GroupRollCall>()
  const [joinedGroup, setJoinedGroup] = useState(false)
  const [joinName, setJoinName] = useState(() => localStorage.getItem('booperName') || '')
  const [cert, show] = useState<Certificate>()
  const [pair, match] = useState<Duel>()
  const started = useRef(performance.now())
  const panel = useRef<HTMLElement>(null)
  const inGame = screen === 'game'
  const invited = !!incoming && !finished(incoming)
  const joiningGroup = inGame && !!group && !joinedGroup
  const withName = invited ? incoming.name : partner
  const activeStyles = holiday ? styles : baseStyles
  const newYear = isNewYearPhase(now)
  const pool = holiday ? holidayQuips : quips
  const text = busy
    ? 'Scanning…'
    : invited
      ? 'Another one?!'
      : joiningGroup
        ? 'A whole group?!'
        : pool[line % pool.length]

  function outcomeProbes(): [string, string] {
    if (screen === 'result') return ['A meatbag?!', 'It’s warm!']
    if (screen === 'mutual')
      return pair?.note ? ['Ah, silicon.', 'So dry!'] : ['Two?!', 'Talking?!']
    return ['', '']
  }
  const [leftOutcomeText, rightOutcomeText] = outcomeProbes()

  useEffect(() => {
    const clock = setInterval(() => tick(Date.now()), 1000)
    if (isRegistry || publicHandle) {
      if (publicHandle) void load()
      return () => clearInterval(clock)
    }
    const chatter = setInterval(() => change((n) => n + 1), 5800)
    const refresh = () =>
      api<Stats>('stats')
        .then((data) => {
          update(data)
          if (data.siteKey) prepareCheck(data.siteKey)
        })
        .catch(() => {})
    refresh()
    const timer = setInterval(refresh, 12000)
    const savedToken = loadSessionToken()
    if (savedToken) {
      api<Scan & { duel?: Duel | null }>('session', undefined, savedToken)
        .then((restored) => {
          record({ token: restored.token, boop: restored.boop, cert: restored.cert })
          if (restored.cert) {
            if (!partner) show(restored.cert)
            setJoinName((prev) => prev || restored.cert!.handle)
          }
          if (restored.duel && !duelId && !groupId && !partner) send(restored.duel)
        })
        .catch(() => clearSessionToken())
    }
    const onPop = () => {
      if (/^\/how-it-works\/?$/i.test(location.pathname)) go('guide')
      else if (screen === 'guide') go(scan ? 'result' : 'game')
    }
    window.addEventListener('popstate', onPop)
    async function load() {
      if (isGuidePath) return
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
          if (duel.sender.style === 'santa') setHoliday(true)
          pick(duel.sender.style)
        } else if (groupId) {
          const g = await api<GroupRollCall>('group/' + groupId)
          setGroup(g)
          if (g.style === 'santa') setHoliday(true)
          pick(g.style)
          const already = Number(localStorage.getItem('group:' + g.id)) > Date.now()
          setJoinedGroup(already)
          if (already) {
            go('group')
            return
          }
        } else if (publicHandle || partner) {
          const data = await api<Certificate>(
            'cert/' + encodeURIComponent(publicHandle || partner!),
          )
          show(data)
          if (publicHandle) {
            go('certificate')
            return
          }
          if (data.style === 'santa') setHoliday(true)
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
      window.removeEventListener('popstate', onPop)
      clearInterval(timer)
      clearInterval(chatter)
      clearInterval(clock)
    }
  }, [])

  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    if (screen !== 'game') window.scrollTo(0, 0)
  }, [screen, sent?.id])

  // Stream live duel replies over SSE, with automatic fallback to 2s polling.
  useEffect(() => {
    if (!sent || finished(sent)) return
    const targetId = sent.id
    let disposed = false
    let timer: ReturnType<typeof setInterval> | undefined

    function resolve(duel: Duel) {
      if (disposed || !finished(duel)) return
      disposed = true
      if (timer) clearInterval(timer)
      es?.close()
      send(duel)
      match(duel)
      // Don't discard a handle or DID the player is typing.
      go((current) => (['certificate', 'claim', 'guide'].includes(current) ? current : 'mutual'))
      play(duel.note ? 'bot' : 'pair')
    }

    function startPolling() {
      if (disposed || timer) return
      timer = setInterval(async () => {
        try {
          resolve(await api<Duel>('duel/' + targetId))
        } catch {
          /* A transient disconnect can recover on the next poll. */
        }
      }, 2000)
    }

    const es =
      typeof EventSource !== 'undefined'
        ? new EventSource('/api/duel/' + targetId + '/stream')
        : null
    if (es) {
      es.onmessage = (event) => {
        try {
          resolve(JSON.parse(event.data) as Duel)
        } catch {
          /* Ignore malformed frames. */
        }
      }
      es.onerror = () => {
        startPolling()
      }
    } else {
      startPolling()
    }

    return () => {
      disposed = true
      es?.close()
      if (timer) clearInterval(timer)
    }
  }, [sent])

  // Stream live Group Chat Roll-Call updates over SSE when viewing a group board.
  useEffect(() => {
    if (!group || screen !== 'group') return
    const targetId = group.id
    let disposed = false
    let timer: ReturnType<typeof setInterval> | undefined

    const applyUpdate = (next: GroupRollCall) => {
      if (disposed) return
      setGroup(next)
    }

    function startPolling() {
      if (disposed || timer) return
      timer = setInterval(async () => {
        try {
          applyUpdate(await api<GroupRollCall>('group/' + targetId))
        } catch {
          /* Ignore transient poll errors. */
        }
      }, 2500)
    }

    const es =
      typeof EventSource !== 'undefined'
        ? new EventSource('/api/group/' + targetId + '/stream')
        : null
    if (es) {
      es.onmessage = (event) => {
        try {
          applyUpdate(JSON.parse(event.data) as GroupRollCall)
        } catch {
          /* Ignore malformed frames. */
        }
      }
      es.onerror = () => {
        startPolling()
      }
    } else {
      startPolling()
    }

    return () => {
      disposed = true
      es?.close()
      if (timer) clearInterval(timer)
    }
  }, [group?.id, screen])

  function choose(next: Style) {
    if (busy) return
    pick(next)
    report('')
    play('select')
  }
  const pressRef = useRef<() => void>(() => {})
  async function press() {
    if (busy) return
    const ms = Math.round(performance.now() - started.current)
    scanning(true)
    report('')
    play(style)
    navigator.vibrate?.(25)
    try {
      const current = stats || (await api<Stats>('stats'))
      const trimmedJoinName = joinName.trim()
      if (joiningGroup && trimmedJoinName) localStorage.setItem('booperName', trimmedJoinName)
      const [data] = await Promise.all([
        boop(
          style,
          ms,
          current,
          invited ? incoming.id : undefined,
          'auto',
          joiningGroup ? group.id : undefined,
          joiningGroup ? trimmedJoinName || undefined : undefined,
        ),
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
      } else if (joiningGroup && data.group) {
        localStorage.setItem('group:' + data.group.id, String(Date.now() + 604800000))
        setGroup(data.group)
        setJoinedGroup(true)
        go('group')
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
  pressRef.current = () => void press()

  useEffect(() => {
    if (!inGame || modal || busy) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const keys = activeStyles.map((_, i) => String(i + 1))
      const idx = keys.indexOf(event.key)
      if (idx >= 0) {
        event.preventDefault()
        choose(activeStyles[idx])
        return
      }
      if (event.code === 'Space' && tag !== 'BUTTON' && tag !== 'A') {
        event.preventDefault()
        pressRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [inGame, modal, busy, activeStyles])

  function again() {
    if (duelId || groupId || partner || publicHandle || isGuidePath) {
      location.assign(home)
      return
    }
    started.current = performance.now()
    match(undefined)
    send(undefined)
    setGroup(undefined)
    setJoinedGroup(false)
    report('')
    go('game')
  }
  function openGuide() {
    if (location.pathname !== '/how-it-works') {
      history.pushState(null, '', '/how-it-works')
    }
    go('guide')
    play('select')
  }
  function closeGuide() {
    if (isGuidePath) {
      location.assign(home)
      return
    }
    if (location.pathname === '/how-it-works') {
      history.pushState(null, '', '/')
    }
    started.current = performance.now()
    go(scan ? (pair ? 'mutual' : 'result') : 'game')
    play('select')
  }
  function toggle() {
    if (sound) localStorage.setItem('mute', '1')
    else localStorage.removeItem('mute')
    setSound(!sound)
    play('select')
  }
  function toggleHoliday() {
    const next = !holiday
    localStorage.setItem('holiday', next ? '1' : '0')
    setHoliday(next)
    if (!next && style === 'santa') pick('cat')
    play('select')
  }
  async function syncExistingPasskey() {
    const current = stats || (await api<Stats>('stats'))
    const ms = Math.max(0, Math.round(performance.now() - started.current))
    const data = await boop(
      style,
      ms,
      current,
      invited ? incoming.id : undefined,
      'get',
      joiningGroup ? group.id : undefined,
      joiningGroup ? joinName.trim() || undefined : undefined,
    )
    update({ ...current, count: data.boop.number })
    record(data)
    show(data.cert || undefined)
    open(null)
    if (invited) {
      const duel = { ...incoming, reply: data.boop }
      receive(duel)
      match(duel)
      go('mutual')
      play('pair')
    } else if (joiningGroup && data.group) {
      localStorage.setItem('group:' + data.group.id, String(Date.now() + 604800000))
      setGroup(data.group)
      setJoinedGroup(true)
      go('group')
      play('pair')
    } else if (data.cert) {
      go('certificate')
      play('win')
    } else {
      go('result')
      play('win')
    }
  }
  const bureau = !!publicHandle || isRegistry || screen === 'certificate' || screen === 'claim'
  const awaitingReply = screen === 'waiting' || (screen === 'share' && !!sent)
  const outgoing = !!pair && pair.id === sent?.id
  const close = () => open(null)
  return (
    <>
      {bureau ? (
        <DepartmentHeader />
      ) : (
        <>
          <Sky holiday={holiday} newYear={newYear} />
          <header>
            <div className="ticker">
              <i /> <strong>{stats?.count.toLocaleString('en-US') ?? '…'}</strong> boops{' '}
              <span>worldwide</span>
            </div>
            <nav>
              <button
                className={'tool' + (holiday ? ' festiveOn' : '')}
                onClick={toggleHoliday}
                aria-label="Holiday mode"
                aria-pressed={holiday}
                title={holiday ? 'Disable Winter Holiday mode' : 'Enable Winter Holiday mode'}
              >
                <Icon name="snow" />
              </button>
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
        </>
      )}
      <main>
        {screen === 'registry' ? (
          <Registry />
        ) : screen === 'guide' ? (
          <Guide demo={!!stats?.demo} holiday={holiday} onBack={closeGuide} />
        ) : inGame ? (
          <section className={'play' + (busy ? ' scanning' : '')}>
            <Title />
            {invited ? (
              <div className="invitation postcard">
                <Postage kind={incoming.sender.style} holiday={holiday} />
                {incoming.greeting && <div className="holidayRibbon">“{incoming.greeting}”</div>}
                <b>{withName}</b> booped the {toys[incoming.sender.style].object}{' '}
                {ago(incoming.sender.time, now)} ({seconds(incoming.sender.ms)}).
              </div>
            ) : joiningGroup ? (
              <div className="invitation groupInvite">
                <b>{group.title}</b> · {group.entries.filter((e) => e.kind === 'boop').length}{' '}
                humans checked in!
                {group.greeting && <div className="holidayRibbon">“{group.greeting}”</div>}
                <div className="joinNameRow">
                  <input
                    aria-label="Your name for roll-call"
                    placeholder="Your first name (optional)"
                    value={joinName}
                    maxLength={28}
                    onChange={(e) => setJoinName(e.target.value)}
                  />
                  <button type="button" className="textLink" onClick={() => go('group')}>
                    Peek scoreboard →
                  </button>
                </div>
              </div>
            ) : null}
            <div className="prompt" aria-live="polite">
              {busy
                ? 'Scanning for meat…'
                : invited
                  ? 'Your turn. Boop back!'
                  : joiningGroup
                    ? 'Tap to join the roll-call!'
                    : partner
                      ? 'Boop with ' + partner + '!'
                      : toys[style].prompt}
            </div>
            <div className="stage">
              <Probe
                side="left"
                text={busy || invited || joiningGroup || line % 2 === 0 ? text : ''}
              />
              <Probe
                side="right"
                text={
                  busy
                    ? 'Wait…'
                    : invited
                      ? 'Hold still!'
                      : joiningGroup
                        ? 'Race them!'
                        : line % 2 === 0
                          ? ''
                          : text
                }
              />
              <span className="halo" aria-hidden="true" />
              <button
                className="target"
                key={style}
                aria-label={toys[style].prompt}
                disabled={busy}
                onClick={press}
              >
                <Sprite kind={style} holiday={holiday} />
              </button>
              {busy && <Burst style={style} />}
            </div>
            <div
              className={'picker' + (activeStyles.length > 4 ? ' five' : '')}
              role="group"
              aria-label="Choose a booper"
            >
              {activeStyles.map((key, idx) => (
                <button
                  key={key}
                  data-key={idx + 1}
                  onClick={() => choose(key)}
                  aria-pressed={style === key}
                  disabled={busy}
                >
                  <Sprite kind={key} holiday={holiday} />
                  {toys[key].name}
                </button>
              ))}
            </div>
            {(invited || joiningGroup) && (
              <small>
                {stats?.demo
                  ? 'Local preview · No passkey required.'
                  : 'Uses your device passkey. No account or biometrics shared.'}
              </small>
            )}
            {error && (
              <div className="error" role="alert">
                {error} {(invited || joiningGroup) && <a href={home}>Play solo</a>}
              </div>
            )}
          </section>
        ) : (
          <section
            className={'outcome ' + (awaitingReply ? 'waiting' : screen)}
            ref={panel}
            tabIndex={-1}
          >
            {['result', 'mutual', 'loading', 'missing'].includes(screen) && !bureau && (
              <>
                <Probe side="left" text={leftOutcomeText} />
                <Probe side="right" text={rightOutcomeText} />
              </>
            )}
            {(screen === 'result' ||
              (screen === 'mutual' && pair?.reply) ||
              (screen === 'group' && joinedGroup)) && (
              <Confetti kind={screen === 'result' ? 'win' : 'pair'} />
            )}
            <div className="panel inside" key={awaitingReply ? 'waiting' : screen}>
              {screen === 'loading' && <h2>Finding signal…</h2>}
              {screen === 'missing' && (
                <>
                  <h2>{bureau ? 'Record not found' : 'Lost in space'}</h2>
                  <p>{error}</p>
                </>
              )}
              {screen === 'result' && scan && (
                <Result scan={scan} partner={partner} holiday={holiday} />
              )}
              {screen === 'waiting' && sent && <Waiting duel={sent} holiday={holiday} />}
              {screen === 'mutual' && pair && (
                <Mutual duel={pair} sender={outgoing} me={!!scan && !outgoing} holiday={holiday} />
              )}
              {screen === 'share' && scan && (
                <Share scan={scan} sent={sent} holiday={holiday} onSent={send} />
              )}
              {screen === 'groupCreate' && scan && (
                <GroupCreate
                  scan={scan}
                  holiday={holiday}
                  onCreated={(g) => {
                    setGroup(g)
                    setJoinedGroup(true)
                    go('group')
                    play('win')
                  }}
                />
              )}
              {screen === 'group' && group && (
                <GroupBoard
                  group={group}
                  joined={joinedGroup}
                  holiday={holiday}
                  onJoin={() => {
                    started.current = performance.now()
                    go('game')
                  }}
                  onBotConfess={() => {
                    open('bot')
                    play('bot')
                  }}
                />
              )}
              {screen === 'claim' && scan && (
                <Claim
                  scan={scan}
                  demo={!!stats?.demo}
                  onSync={syncExistingPasskey}
                  claimed={(data) => {
                    show(data)
                    record((prev) => (prev ? { ...prev, cert: data } : prev))
                    setJoinName((prev) => prev || data.handle)
                    go('certificate')
                    play('win')
                  }}
                />
              )}
              {screen === 'certificate' && cert && (
                <Trophy cert={cert} scan={scan} now={now} holiday={holiday} onUpdate={show} />
              )}
              {(screen === 'result' || screen === 'mutual') && scan && (
                <div className="nextMoves">
                  <button
                    className="primary"
                    onClick={() => {
                      if (finished(sent)) send(undefined)
                      go('share')
                    }}
                  >
                    {sent && !finished(sent)
                      ? 'View challenge link'
                      : holiday
                        ? 'I booped. Your turn! · Holiday Card'
                        : 'I booped. Your turn!'}
                  </button>
                  <button className="secondary" onClick={() => go('groupCreate')}>
                    Start a group chat roll-call
                  </button>
                  <button className="secondary" onClick={() => go(cert ? 'certificate' : 'claim')}>
                    {cert ? 'View my Meat Certificate' : 'Claim my Meat Certificate'}
                  </button>
                </div>
              )}
              {screen !== 'loading' &&
                !(publicHandle && cert) &&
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
      {bureau ? (
        <footer className="bureauFoot">
          {publicHandle && cert ? (
            <a className="refreshOwner" href={home}>
              Is this you? Boop to refresh →
            </a>
          ) : (
            <span>Department of Ambient Meat · Public records</span>
          )}
          <span>A passkey check can’t verify a person’s identity.</span>
          <a href={home + 'how-it-works'}>How it works ↗</a>
        </footer>
      ) : (
        <footer>
          {inGame ? (
            <div className="footerLinks">
              {scan && !invited && !joiningGroup && !partner && (
                <button
                  type="button"
                  className="resumeBtn"
                  onClick={() => {
                    go(cert ? 'certificate' : 'result')
                    play('select')
                  }}
                >
                  {cert ? 'My Certificate (@' + cert.handle + ') →' : 'Resume my boop →'}
                </button>
              )}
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
            </div>
          ) : (
            <div className="footerLinks">
              <a href={home}>Bots Can't Boop</a>
              {screen !== 'guide' && (
                <button type="button" className="textLink" onClick={openGuide}>
                  Behind the boop →
                </button>
              )}
            </div>
          )}
        </footer>
      )}
      {modal === 'about' && (
        <About
          demo={!!stats?.demo}
          onSync={syncExistingPasskey}
          onGuide={openGuide}
          close={close}
        />
      )}
      {modal === 'help' && <Help demo={!!stats?.demo} close={close} />}
      {modal === 'bot' && (
        <Bot
          incoming={invited ? incoming : undefined}
          group={joiningGroup || screen === 'group' ? group : undefined}
          close={close}
          onGroupNote={(updated) => {
            setGroup(updated)
            go('group')
            play('bot')
          }}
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
