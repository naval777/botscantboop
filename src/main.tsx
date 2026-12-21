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
import './greetings.css'
import './department.css'
import './round.css'
import { finish, collection, type Round } from './round'
import { Ping } from './Ping'
import { DepartmentHeader, Registry } from './Department'
import { Postage } from './Scenes'
import { Sky } from './Sky'
import { Burst, Confetti, Probe, Sprite, Icon } from './Art'
import {
  baseStyles,
  boopTime,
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
  clearCheck,
  duelId,
  getInitialHolidayMode,
  groupId,
  home,
  isGuidePath,
  isRegistry,
  loadSeenDuels,
  loadSessionToken,
  loadTrackedDuels,
  loadTrackedGroups,
  markDuelSeen,
  meatDomain,
  partner,
  play,
  prepareCheck,
  pruneTrackedDuels,
  pruneTrackedGroups,
  publicHandle,
  recordTrackedDuel,
  recordTrackedGroup,
  removeTrackedDuel,
  type DuelHistory,
  type Scan,
  type Stats,
} from './game'
import {
  About,
  Bot,
  Challenges,
  Claim,
  GroupBoard,
  GroupCreate,
  Help,
  Mutual,
  Modal,
  Result,
  Share,
  Trophy,
  Dispatch,
  Mail,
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
  'Ping a chatbot!',
  'It has fingers!',
  'A wild human?',
  'Check for Wi-Fi.',
  'Suspiciously warm.',
  'Do we poke it?',
]
const holidayQuips = [
  'Lights on dead trees?!',
  'Can robots boop too?',
  'Is that... Santa?!',
  'Out of office? Cozy.',
  'Surviving into 2027?',
  'Festive fingers!',
  'Warm cocoa detected.',
  'Ho-ho-hold still!',
]
type Screen =
  | 'registry'
  | 'game'
  | 'result'
  | 'share'
  | 'challenge'
  | 'challenges'
  | 'groupCreate'
  | 'group'
  | 'claim'
  | 'certificate'
  | 'mutual'
  | 'loading'
  | 'missing'
  | 'mail'
  | 'waiting'
const finished = (d?: Duel) => !!(d?.reply || d?.note)

function App() {
  const [screen, go] = useState<Screen>(
    isRegistry ? 'registry' : duelId || groupId || publicHandle || partner ? 'loading' : 'game',
  )
  const [holiday, setHoliday] = useState<boolean>(getInitialHolidayMode)
  const [style, pick] = useState<Style>('cat')
  const [sound, setSound] = useState(!localStorage.getItem('mute'))
  const [modal, open] = useState<'help' | 'about' | 'bot' | null>(null)
  const [stats, update] = useState<Stats>()
  const [now, tick] = useState(Date.now())
  const [line, change] = useState(0)
  const [scan, record] = useState<Scan>()
  const [phase, setPhase] = useState<'ready' | 'checking' | 'saving'>('ready')
  const busy = phase !== 'ready'
  const [error, report] = useState('')
  const [sent, send] = useState<Duel>()
  const [sentExpired, setSentExpired] = useState(false)
  const [duelHistory, setDuelHistory] = useState<DuelHistory>({
    sent: [],
    received: [],
    groups: [],
  })
  const [historyLoading, setHistoryLoading] = useState(false)
  const [seenDuels, setSeenDuels] = useState<Set<string>>(loadSeenDuels)
  const [replyToast, setReplyToast] = useState<Duel | null>(null)
  const [rematchTarget, setRematchTarget] = useState('')
  const [copiedId, setCopiedId] = useState('')
  const [incoming, receive] = useState<Duel>()
  const [group, setGroup] = useState<GroupRollCall>()
  const [groupExpired, setGroupExpired] = useState(false)
  const [joinedGroup, setJoinedGroup] = useState(false)
  const pendingSentIdsRef = useRef<Set<string>>(new Set())
  const activeScreenRef = useRef<Screen>(screen)
  activeScreenRef.current = screen
  const activePairIdRef = useRef<string | undefined>(undefined)
  const [joinName, setJoinName] = useState(() => localStorage.getItem('booperName') || '')
  const [cert, show] = useState<Certificate>()
  const [pair, match] = useState<Duel>()
  activePairIdRef.current = pair?.id
  const [guide, setGuide] = useState(isGuidePath)
  const [round, setRound] = useState<Round>()
  const [ping, setPing] = useState(false)
  const [botLink, setBotLink] = useState<{ number: number; duel?: Duel; error?: string }>()
  const [verificationError, setVerificationError] = useState<{
    message: string
    mode: 'auto' | 'get'
  }>()
  const [collected, setCollected] = useState(collection)
  const savedNewScan = useRef(false)
  const panel = useRef<HTMLElement>(null)
  const guidePanel = useRef<HTMLElement>(null)
  const inGame = screen === 'game' && !guide
  const invited = !!incoming && !finished(incoming)
  const joiningGroup = inGame && !!group && !joinedGroup
  const activeStyles = holiday ? styles : baseStyles
  const newYear = isNewYearPhase(now)
  const pool = holiday ? holidayQuips : quips
  const playerCount = group?.entries.filter((entry) => entry.kind === 'boop').length ?? 0
  const saving = phase === 'saving' || (busy && stats?.demo)
  const text = saving
    ? 'Got it!'
    : busy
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

  function markSeen(id: string) {
    markDuelSeen(id)
    setSeenDuels((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  function upsertHistory(duel: Duel, role: 'sent' | 'received') {
    recordTrackedDuel(duel, role)
    if (role === 'sent' && !finished(duel)) {
      pendingSentIdsRef.current.add(duel.id)
    } else if (role === 'sent' && finished(duel)) {
      pendingSentIdsRef.current.delete(duel.id)
    }
    setDuelHistory((prev) => {
      const list = prev[role].filter((item) => item.id !== duel.id)
      return { ...prev, [role]: [duel, ...list].slice(0, 30) }
    })
  }

  function upsertGroupHistory(g: GroupRollCall) {
    recordTrackedGroup(g)
    setDuelHistory((prev) => {
      const list = prev.groups.filter((item) => item.id !== g.id)
      return { ...prev, groups: [g, ...list].slice(0, 20) }
    })
  }

  async function cancelChallenge(id: string) {
    if (!scan?.token) throw Error('Boop again to cancel this challenge.')
    await api('duel/' + encodeURIComponent(id) + '/cancel', {}, scan.token)
    removeTrackedDuel(id)
    pendingSentIdsRef.current.delete(id)
    setDuelHistory((prev) => ({
      ...prev,
      sent: prev.sent.filter((item) => item.id !== id),
    }))
    if (sent?.id === id) send(undefined)
    play('select')
  }

  function applyHistoryUpdate(next: DuelHistory) {
    const previouslyPending = pendingSentIdsRef.current
    const newlyReplied = next.sent.find(
      (d) =>
        finished(d) &&
        previouslyPending.has(d.id) &&
        !(activeScreenRef.current === 'mutual' && activePairIdRef.current === d.id),
    )
    pendingSentIdsRef.current = new Set(next.sent.filter((d) => !finished(d)).map((d) => d.id))
    setDuelHistory(next)
    if (newlyReplied) {
      setReplyToast(newlyReplied)
      play(newlyReplied.note ? 'bot' : 'pair')
    }
  }

  async function refreshHistory(tokenOverride?: string) {
    const token = tokenOverride ?? scan?.token
    const tracked = loadTrackedDuels()
    const trackedGroups = loadTrackedGroups()
    if (!token && tracked.length === 0 && trackedGroups.length === 0) {
      applyHistoryUpdate({ sent: [], received: [], groups: [] })
      return
    }
    setHistoryLoading(true)
    try {
      let nextSent: Duel[] = []
      let nextReceived: Duel[] = []
      let nextGroups: GroupRollCall[] = []
      if (token) {
        const res = await api<DuelHistory>('duels', undefined, token)
        nextSent = res.sent
        nextReceived = res.received
        nextGroups = res.groups || []
      }
      const knownIds = new Set([...nextSent.map((d) => d.id), ...nextReceived.map((d) => d.id)])
      const missingTracked = tracked.filter((ref) => !knownIds.has(ref.id))
      if (missingTracked.length > 0) {
        const lookup = await api<{ duels: Duel[] }>(
          'duels/lookup?ids=' + encodeURIComponent(missingTracked.map((ref) => ref.id).join(',')),
        )
        const roleById = new Map(missingTracked.map((ref) => [ref.id, ref.role]))
        const foundIds = new Set<string>()
        for (const duel of lookup.duels) {
          foundIds.add(duel.id)
          if (roleById.get(duel.id) === 'received') nextReceived.push(duel)
          else nextSent.push(duel)
        }
        pruneTrackedDuels(foundIds, new Set(missingTracked.map((ref) => ref.id)))
      }
      const knownGroupIds = new Set(nextGroups.map((g) => g.id))
      const missingGroups = trackedGroups.filter((ref) => !knownGroupIds.has(ref.id))
      if (missingGroups.length > 0) {
        const gLookup = await api<{ groups: GroupRollCall[] }>(
          'groups/lookup?ids=' + encodeURIComponent(missingGroups.map((ref) => ref.id).join(',')),
        )
        const foundGroupIds = new Set<string>()
        for (const g of gLookup.groups) {
          foundGroupIds.add(g.id)
          nextGroups.push(g)
        }
        pruneTrackedGroups(foundGroupIds, new Set(missingGroups.map((ref) => ref.id)))
      }
      applyHistoryUpdate({ sent: nextSent, received: nextReceived, groups: nextGroups })
    } catch {
      /* Ignore transient refresh failures. */
    } finally {
      setHistoryLoading(false)
    }
  }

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
        })
        .catch(() => {})
    refresh()
    const timer = setInterval(refresh, 12000)
    const savedToken = loadSessionToken()
    if (savedToken) {
      api<Scan & { duel?: Duel | null; history?: DuelHistory }>('session', undefined, savedToken)
        .then((restored) => {
          if (savedNewScan.current) return
          record({ token: restored.token, boop: restored.boop, cert: restored.cert })
          if (restored.cert) {
            if (!partner) show(restored.cert)
            setJoinName((prev) => prev || restored.cert!.handle)
          }
          if (restored.history) {
            const normalized: DuelHistory = {
              sent: restored.history.sent,
              received: restored.history.received,
              groups: restored.history.groups || [],
            }
            pendingSentIdsRef.current = new Set(
              normalized.sent.filter((d) => !finished(d)).map((d) => d.id),
            )
            setDuelHistory(normalized)
            for (const d of normalized.sent) recordTrackedDuel(d, 'sent')
            for (const d of normalized.received) recordTrackedDuel(d, 'received')
            for (const g of normalized.groups) recordTrackedGroup(g)
            // Recognize our own challenge link even on a second device without localStorage sent:<id>.
            if (duelId) {
              const ownedDuel = normalized.sent.find((d) => d.id === duelId)
              if (ownedDuel) {
                receive(undefined)
                send(ownedDuel)
                if (finished(ownedDuel)) {
                  match(ownedDuel)
                  markSeen(ownedDuel.id)
                  go('mutual')
                } else {
                  go('waiting')
                }
              }
            }
          }
          if (restored.duel && !duelId && !groupId && !partner) send(restored.duel)
        })
        .catch(() => {
          if (!savedNewScan.current) clearSessionToken()
          void refreshHistory('')
        })
    } else if (!duelId && !groupId && !partner) {
      void refreshHistory('')
    }
    const onPop = () => {
      setPing(false)
      setGuide(/^\/how-it-works\/?$/i.test(location.pathname))
      open(null)
    }
    window.addEventListener('popstate', onPop)
    async function load() {
      if (isGuidePath) return
      try {
        if (duelId) {
          const duel = await api<Duel>('duel/' + duelId, undefined, savedToken || undefined)
          const mine = !!duel.mine || Number(localStorage.getItem('sent:' + duel.id)) > Date.now()
          if (mine) {
            send(duel)
            upsertHistory(duel, 'sent')
          } else {
            receive(duel)
            if (duel.target && duel.target !== 'AI Chatbot') {
              setJoinName((prev) => prev || duel.target!)
            }
          }
          if (finished(duel)) {
            match(duel)
            if (mine) markSeen(duel.id)
            go('mutual')
            return
          }
          if (mine) {
            go('waiting')
            return
          }
          if (duel.sender.style === 'santa') setHoliday(true)
          pick(duel.sender.style)
          if (duel.card) {
            go('mail')
            return
          }
        } else if (groupId) {
          const g = await api<GroupRollCall>('group/' + groupId)
          setGroup(g)
          if (g.style === 'santa') setHoliday(true)
          pick(g.style)
          const already = Number(localStorage.getItem('group:' + g.id)) > Date.now()
          setJoinedGroup(already)
          if (already) upsertGroupHistory(g)
          if (already || g.entries.length >= 25) {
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
    if (guide) guidePanel.current?.focus({ preventScroll: true })
    else panel.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [screen, guide, sent?.id])

  // Stream live duel replies over SSE, falling back to polling only on repeated SSE errors,
  // and cleanly handling expiration without running duplicate loops.
  useEffect(() => {
    setSentExpired(false)
    if (!sent || finished(sent)) return
    if (sent.expires && sent.expires <= Date.now()) {
      setSentExpired(true)
      return
    }
    const targetId = sent.id
    let disposed = false
    let timer: ReturnType<typeof setInterval> | undefined
    let errorCount = 0
    let lastErrorAt = 0

    function resolve(duel: Duel) {
      if (disposed || !finished(duel)) return
      disposed = true
      if (timer) clearInterval(timer)
      es?.close()
      send(duel)
      upsertHistory(duel, 'sent')
      setPing(false)
      setBotLink((current) => (current?.duel?.id === duel.id ? undefined : current))
      match(duel)
      markSeen(duel.id)
      // A reply must not replace a round, a draft or another player's invitation.
      go((current) => (['waiting', 'share', 'result'].includes(current) ? 'mutual' : current))
      play(duel.note ? 'bot' : 'pair')
    }

    function handleExpired() {
      if (disposed) return
      disposed = true
      if (timer) clearInterval(timer)
      es?.close()
      setSentExpired(true)
      setDuelHistory((prev) => ({
        ...prev,
        sent: prev.sent.filter((item) => item.id !== targetId),
      }))
    }

    async function pollOnce() {
      if (disposed || document.hidden) return
      try {
        const res = await fetch('/api/duel/' + targetId, { signal: AbortSignal.timeout(10000) })
        if (res.status === 404) {
          handleExpired()
          return
        }
        if (res.ok) {
          const duel = (await res.json()) as Duel
          if (finished(duel)) resolve(duel)
        }
      } catch {
        /* A transient disconnect can recover on the next poll. */
      }
    }

    function startPolling() {
      if (disposed || timer) return
      es?.close()
      timer = setInterval(() => void pollOnce(), 3000)
    }

    const onVisibility = () => {
      if (!document.hidden && !disposed) void pollOnce()
    }
    document.addEventListener('visibilitychange', onVisibility)

    const es =
      typeof EventSource !== 'undefined'
        ? new EventSource('/api/duel/' + targetId + '/stream')
        : null
    if (es) {
      es.onmessage = (event) => {
        errorCount = 0
        try {
          resolve(JSON.parse(event.data) as Duel)
        } catch {
          /* Ignore malformed frames. */
        }
      }
      es.addEventListener('expired', handleExpired)
      es.onerror = () => {
        if (disposed) return
        const now = Date.now()
        if (now - lastErrorAt < 10_000) errorCount++
        else errorCount = 1
        lastErrorAt = now
        if (errorCount >= 2) {
          startPolling()
        }
      }
    } else {
      startPolling()
    }

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibility)
      es?.close()
      if (timer) clearInterval(timer)
    }
  }, [sent?.id, sent?.reply, sent?.note])

  // Stream live Group Chat Roll-Call updates over SSE, cleanly falling back to polling
  // only on repeated SSE failures and handling expiration.
  useEffect(() => {
    setGroupExpired(false)
    if (!group || screen !== 'group') return
    if (group.expiresAt <= Date.now()) {
      setGroupExpired(true)
      return
    }
    const targetId = group.id
    let disposed = false
    let timer: ReturnType<typeof setInterval> | undefined
    let errorCount = 0
    let lastErrorAt = 0

    const applyUpdate = (next: GroupRollCall) => {
      if (disposed) return
      setGroup(next)
      if (joinedGroup) upsertGroupHistory(next)
    }

    const handleExpired = () => {
      if (disposed) return
      disposed = true
      if (timer) clearInterval(timer)
      es?.close()
      setGroupExpired(true)
    }

    async function pollOnce() {
      if (disposed || document.hidden) return
      try {
        const res = await fetch('/api/group/' + targetId, { signal: AbortSignal.timeout(10000) })
        if (res.status === 404) {
          handleExpired()
          return
        }
        if (res.ok) {
          applyUpdate((await res.json()) as GroupRollCall)
        }
      } catch {
        /* Ignore transient poll errors. */
      }
    }

    function startPolling() {
      if (disposed || timer) return
      es?.close()
      timer = setInterval(() => void pollOnce(), 3000)
    }

    const onVisibility = () => {
      if (!document.hidden && !disposed) void pollOnce()
    }
    document.addEventListener('visibilitychange', onVisibility)

    const es =
      typeof EventSource !== 'undefined'
        ? new EventSource('/api/group/' + targetId + '/stream')
        : null
    if (es) {
      es.onmessage = (event) => {
        errorCount = 0
        try {
          applyUpdate(JSON.parse(event.data) as GroupRollCall)
        } catch {
          /* Ignore malformed frames. */
        }
      }
      es.addEventListener('expired', handleExpired)
      es.onerror = () => {
        if (disposed) return
        const now = Date.now()
        if (now - lastErrorAt < 10_000) errorCount++
        else errorCount = 1
        lastErrorAt = now
        if (errorCount >= 2) {
          startPolling()
        }
      }
    } else {
      startPolling()
    }

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibility)
      es?.close()
      if (timer) clearInterval(timer)
    }
  }, [group?.id, screen, joinedGroup])

  // Watch for replies across ALL other pending challenges so players get live notifications
  // even when they've moved on from a waiting screen.
  const otherWaitingCount = duelHistory.sent.filter(
    (d) => !finished(d) && d.id !== sent?.id,
  ).length
  useEffect(() => {
    if (otherWaitingCount === 0 || isRegistry || publicHandle || guide) return
    const timer = setInterval(() => {
      if (!document.hidden) void refreshHistory()
    }, 15_000)
    return () => clearInterval(timer)
  }, [otherWaitingCount, scan?.token, guide])

  function choose(next: Style) {
    if (busy) return
    pick(next)
    report('')
    play('select')
  }
  const pressRef = useRef(() => {})
  pressRef.current = () => void press()

  function next(action: 'challenge' | 'share' | 'groupCreate' | 'claim', target?: string) {
    if (action === 'challenge' || action === 'share') {
      send(undefined)
      match(undefined)
      const cleaned =
        target && !['Someone', 'Challenger', 'AI Chatbot'].includes(target) ? target : ''
      setRematchTarget(cleaned)
    }
    go(action === 'claim' && cert ? 'certificate' : action)
  }

  useEffect(() => {
    if (inGame && stats?.siteKey) prepareCheck(stats.siteKey)
    return clearCheck
  }, [inGame, stats?.siteKey])

  useEffect(() => {
    const onVisible = () => {
      if (document.hidden || isRegistry || publicHandle || guide) return
      if (scan?.token || loadTrackedDuels().length > 0 || loadTrackedGroups().length > 0) {
        void refreshHistory()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [scan?.token, guide])

  async function press(mode: 'auto' | 'get' = 'auto') {
    if (!inGame || modal || busy) return
    const started = performance.now()
    setPhase('checking')
    setVerificationError(undefined)
    try {
      play(style)
      navigator.vibrate?.(25)
      const current = stats || (await api<Stats>('stats'))
      const name = joinName.trim()
      const data = await boop(
        {
          style,
          duel: invited ? incoming.id : undefined,
          group: joiningGroup ? group.id : undefined,
          name: (invited || joiningGroup) && name ? name : undefined,
        },
        current,
        mode,
        started,
        () => setPhase('saving'),
      )
      savedNewScan.current = true
      const completed = finish(data.boop, current.demo)
      setRound(completed)
      setCollected(completed.collected)
      update({ ...current, count: data.boop.number })
      record(data)
      show(data.cert || undefined)
      send(undefined)
      match(undefined)
      if (invited) {
        if (name) localStorage.setItem('booperName', name)
        const duel = data.duel ?? {
          ...incoming,
          reply: data.boop,
          ...(name ? { replyName: name } : {}),
        }
        upsertHistory(duel, 'received')
        markSeen(duel.id)
        receive(duel)
        match(duel)
        go('mutual')
        play('pair')
      } else if (joiningGroup && data.group) {
        if (name) localStorage.setItem('booperName', name)
        upsertGroupHistory(data.group)
        localStorage.setItem('entry:' + data.group.id, String(data.boop.time))
        setGroup(data.group)
        setJoinedGroup(true)
        go('group')
        play('pair')
      } else {
        go('result')
        play('win')
      }
      void refreshHistory(data.token)
    } catch (e) {
      setVerificationError({ message: (e as Error).message, mode })
    } finally {
      setPhase('ready')
    }
  }

  useEffect(() => {
    if (!inGame || modal || busy || verificationError) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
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
  }, [inGame, modal, busy, activeStyles, verificationError])

  function again() {
    if (duelId || groupId || partner || publicHandle || isGuidePath) {
      location.assign(home)
      return
    }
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
    setGuide(true)
    play('select')
  }
  function closeGuide() {
    if (isGuidePath) location.assign(home)
    else history.back()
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
  const bureau =
    !guide && (!!publicHandle || isRegistry || screen === 'certificate' || screen === 'claim')
  const awaitingReply = screen === 'waiting' || (screen === 'share' && !!sent)
  async function onSent(duel: Duel) {
    send(duel)
    upsertHistory(duel, 'sent')
    go('share')
    try {
      await navigator.clipboard.writeText(home + 'b/' + duel.id)
      setCopiedId(duel.id)
      setTimeout(() => setCopiedId(''), 2400)
    } catch {
      // The share screen also offers manual copy.
    }
  }
  function openChallenges() {
    go('challenges')
    play('select')
    void refreshHistory()
  }
  const dispatch = awaitingReply && sent?.card
  const letter = pair ?? incoming
  const outgoing =
    !!pair &&
    (pair.id === sent?.id ||
      duelHistory.sent.some((d) => d.id === pair.id) ||
      Number(localStorage.getItem('sent:' + pair.id)) > Date.now())
  const close = () => open(null)
  const score = scan?.boop
  const currentLink = botLink?.number === score?.number ? botLink : undefined
  const pingDuel = awaitingReply ? sent : currentLink?.duel
  const challengeCount =
    new Set([
      ...duelHistory.sent.map((d) => d.id),
      ...duelHistory.received.map((d) => d.id),
    ]).size + duelHistory.groups.filter((g) => g.expiresAt > now).length
  const unreadReplies = duelHistory.sent.filter((d) => finished(d) && !seenDuels.has(d.id)).length

  async function openPing() {
    setPing(true)
    if (awaitingReply || !scan || (currentLink && !currentLink.error)) return
    const { number } = scan.boop
    setBotLink({ number })
    try {
      // An empty name keeps the player's certificate and any personal invitations private.
      const duel = await api<Duel>('duel', { name: '', target: 'AI Chatbot' }, scan.token)
      upsertHistory(duel, 'sent')
      setBotLink((current) => (current?.number === number ? { number, duel } : current))
    } catch (e) {
      setBotLink((current) =>
        current?.number === number ? { number, error: (e as Error).message } : current,
      )
    }
  }

  useEffect(() => {
    // Listen for a bot note without replacing another open invitation.
    if (ping && screen === 'result' && !sent && pingDuel) send(pingDuel)
  }, [ping, screen, sent, pingDuel])

  const ownReply =
    !!pair?.reply &&
    (Number(localStorage.getItem('reply:' + pair.id)) === pair.reply.number ||
      duelHistory.received.some((d) => d.id === pair.id))
  const ownDuel =
    !!scan &&
    (outgoing
      ? scan.boop.number === pair?.sender.number
      : ownReply && scan.boop.number === pair?.reply?.number)
  const canPlayAgain = (screen === 'result' && !!scan) || (screen === 'mutual' && ownDuel)
  const cue = saving ? 'Saving your boop…' : busy ? 'Confirm on your device…' : toys[style].prompt
  const existingKey = !!localStorage.getItem('passkey')
  return (
    <>
      {bureau ? (
        <DepartmentHeader />
      ) : (
        <>
          <Sky holiday={holiday} newYear={newYear} />
          <header>
            <div className="headerLeft">
              {(!inGame || invited || joiningGroup || partner) && !guide && (
                <button
                  type="button"
                  className="tool homeBtn"
                  disabled={busy}
                  onClick={() => {
                    play('select')
                    again()
                  }}
                  title="Back to home"
                >
                  <span aria-hidden="true">←</span>
                  <span>Home</span>
                </button>
              )}
              <div
                className={'ticker' + (!inGame && !guide ? ' hideMobile' : '')}
                title="Total boops worldwide"
              >
                <i /> <strong>{stats?.count.toLocaleString('en-US') ?? '…'}</strong> boops{' '}
                <span>worldwide</span>
              </div>
            </div>
            <nav>
              <button
                className={'tool' + (holiday ? ' festiveOn' : '')}
                disabled={busy}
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
                disabled={busy}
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
                disabled={busy}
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
      {guide && (
        <main ref={guidePanel} tabIndex={-1}>
          <Guide demo={!!stats?.demo} holiday={holiday} onBack={closeGuide} />
        </main>
      )}
      <main className={guide ? 'hiddenGame' : ''}>
        {screen === 'registry' ? (
          <Registry />
        ) : screen === 'game' ? (
          <section className={busy ? 'play scanning' : 'play'}>
            <Title />
            {invited ? (
              <div className="invitation postcard">
                <Postage kind={incoming.sender.style} holiday={holiday} />
                {incoming.card ? (
                  <button className="readAgain" disabled={busy} onClick={() => go('mail')}>
                    Reopen card
                  </button>
                ) : (
                  <>
                    {incoming.target && incoming.target !== 'AI Chatbot' && (
                      <div className="targetHello">Hey {incoming.target}!</div>
                    )}
                    {incoming.greeting && <div className="holidayRibbon">“{incoming.greeting}”</div>}
                  </>
                )}
                <div className="inviteCopy">
                  <b>{incoming.name}</b> booped the {toys[incoming.sender.style].object}{' '}
                  {ago(incoming.sender.time, now)}{' '}
                  <span className="beatPill">Beat {boopTime(incoming.sender.ms)}</span>
                </div>
                <div className="replyNameRow">
                  <input
                    aria-label="Your name for the challenge"
                    placeholder="Your first name (optional)"
                    disabled={busy}
                    value={joinName}
                    maxLength={28}
                    onChange={(e) => setJoinName(e.target.value)}
                  />
                </div>
              </div>
            ) : joiningGroup ? (
              <div className="invitation groupInvite">
                <b>{group.title}</b> · {playerCount} {playerCount === 1 ? 'player' : 'players'}{' '}
                checked in
                {group.greeting && <div className="holidayRibbon">“{group.greeting}”</div>}
                <div className="joinNameRow">
                  <input
                    aria-label="Your name for the race"
                    placeholder="Your first name (optional)"
                    disabled={busy}
                    value={joinName}
                    maxLength={28}
                    onChange={(e) => setJoinName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="textLink"
                    disabled={busy}
                    onClick={() => go('group')}
                  >
                    View scores →
                  </button>
                </div>
              </div>
            ) : null}
            <div className="prompt" aria-live="assertive" aria-atomic="true">
              {cue}
            </div>
            <div className="roundHint">
              {stats?.demo
                ? 'Demo · Sample score, no passkey needed'
                : busy
                  ? saving
                    ? 'Clock stopped!'
                    : 'The clock stops when you confirm.'
                  : 'Touch ID, Face ID or PIN confirms your tap · No account or biometrics stored'}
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
                    ? saving
                      ? 'Nice!'
                      : 'Go, go, go!'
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
                aria-label={cue}
                onClick={() => void press()}
                disabled={busy}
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
                  {collected.includes(key) && <span className="earned" aria-label="Collected" />}
                  <Sprite kind={key} holiday={holiday} />
                  {toys[key].name}
                </button>
              ))}
            </div>
            <div className="playTag">
              {invited
                ? 'Your time will be sent to ' + incoming.name
                : joiningGroup
                  ? 'Your time will appear on the scoreboard'
                  : partner
                    ? 'Play with ' + partner
                    : 'Race a friend or ping an AI chatbot for fun'}
            </div>
          </section>
        ) : (
          <section
            className={'outcome ' + (dispatch ? 'dispatch' : awaitingReply ? 'waiting' : screen)}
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
              {screen === 'loading' && <h2>Loading…</h2>}
              {screen === 'missing' && (
                <>
                  <h2>{bureau ? 'Record not found' : 'Can’t open this link'}</h2>
                  <p>{error}</p>
                </>
              )}
              {screen === 'result' && score && (
                <Result
                  score={score}
                  round={round}
                  demo={!!stats?.demo}
                  partner={partner}
                  holiday={holiday}
                />
              )}
              {screen === 'mail' && letter?.card && (
                <Mail
                  duel={letter}
                  onNext={() => {
                    go(pair ? 'mutual' : 'game')
                    play('select')
                  }}
                />
              )}
              {awaitingReply && sent && (
                <Dispatch
                  duel={sent}
                  copied={sent.id === copiedId}
                  now={now}
                  expired={sentExpired}
                  challengeCount={challengeCount}
                  onPing={openPing}
                  onChallenges={openChallenges}
                  onNewChallenge={scan ? () => next('challenge') : undefined}
                  onPlayAgain={again}
                  holiday={holiday}
                  another={
                    scan
                      ? () => {
                          send(undefined)
                          go('share')
                        }
                      : undefined
                  }
                />
              )}
              {screen === 'challenges' && (
                <Challenges
                  sent={duelHistory.sent}
                  received={duelHistory.received}
                  groups={duelHistory.groups}
                  seen={seenDuels}
                  now={now}
                  holiday={holiday}
                  loading={historyLoading}
                  hasSession={!!scan}
                  onCancel={cancelChallenge}
                  onRefresh={() => void refreshHistory()}
                  onNewChallenge={scan ? () => next('challenge') : undefined}
                  onPlayAgain={again}
                  onOpenGroup={(g) => {
                    play('select')
                    setGroup(g)
                    setJoinedGroup(true)
                    go('group')
                  }}
                  onOpen={(duel, role) => {
                    play('select')
                    if (finished(duel)) {
                      if (role === 'sent') send(duel)
                      markSeen(duel.id)
                      setReplyToast((prev) => (prev?.id === duel.id ? null : prev))
                      match(duel)
                      go('mutual')
                    } else {
                      send(duel)
                      go('waiting')
                    }
                  }}
                />
              )}
              {screen === 'mutual' && pair && (
                <Mutual duel={pair} sender={outgoing} me={ownReply} holiday={holiday} />
              )}
              {screen === 'mutual' && pair?.card && (
                <button className="textLink" onClick={() => go('mail')}>
                  Reopen card
                </button>
              )}
              {(screen === 'share' || screen === 'challenge') && scan && !sent && (
                <Share
                  scan={scan}
                  quick={screen === 'challenge'}
                  holiday={holiday}
                  defaultTarget={screen === 'challenge' ? rematchTarget : ''}
                  onSent={onSent}
                />
              )}
              {screen === 'groupCreate' && scan && (
                <GroupCreate
                  scan={scan}
                  holiday={holiday}
                  onCreated={(g) => {
                    localStorage.setItem('entry:' + g.id, String(scan.boop.time))
                    upsertGroupHistory(g)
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
                  expired={groupExpired}
                  now={now}
                  challengeCount={challengeCount}
                  onJoin={() => go('game')}
                  onNewRace={scan ? () => next('groupCreate') : again}
                  onChallenges={openChallenges}
                  onBotConfess={() => {
                    open('bot')
                    play('bot')
                  }}
                />
              )}
              {screen === 'claim' && scan && (
                <Claim
                  scan={scan}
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
              {canPlayAgain && (
                <div className="nextMoves">
                  <button
                    className="primary"
                    onClick={() => {
                      const rival =
                        screen === 'mutual' && pair
                          ? outgoing
                            ? pair.replyName || pair.target || ''
                            : pair.name
                          : ''
                      next('challenge', rival)
                    }}
                  >
                    {screen === 'mutual' ? 'Create a rematch link' : 'Challenge a friend'}
                  </button>
                  <button className="secondary replay" onClick={again}>
                    Boop again
                  </button>
                  <button className="secondary ping" onClick={openPing}>
                    <Icon name="bot" /> Ping an AI chatbot
                  </button>
                  <div className="moreMoves">
                    <button className="certMove" onClick={() => next('claim')}>
                      <span className="moveMain">
                        <span className="moveIcon" aria-hidden="true">
                          🥩
                        </span>
                        <span className="moveText">
                          <strong>
                            {cert ? 'View my Meat Certificate' : 'Claim my Meat Certificate'}
                          </strong>
                          <small>
                            {cert
                              ? `${meatDomain}/${cert.handle}`
                              : `Get your ${meatDomain}/name trophy`}
                          </small>
                        </span>
                      </span>
                      <span className="moveArrow" aria-hidden="true">
                        →
                      </span>
                    </button>
                    <div className="moveTiles">
                      <button className="moveTile" onClick={() => next('share')}>
                        <span className="moveIcon" aria-hidden="true">
                          💌
                        </span>
                        <span>Send a greeting card</span>
                        <span className="moveArrow" aria-hidden="true">
                          →
                        </span>
                      </button>
                      <button className="moveTile" onClick={() => next('groupCreate')}>
                        <span className="moveIcon" aria-hidden="true">
                          🏁
                        </span>
                        <span>Start a group race</span>
                        <span className="moveArrow" aria-hidden="true">
                          →
                        </span>
                      </button>
                      {challengeCount > 0 && (
                        <button className="moveTile" onClick={openChallenges}>
                          <span className="moveIcon" aria-hidden="true">
                            ⚔️
                          </span>
                          <span>
                            My challenges ({challengeCount})
                            {unreadReplies > 0 && (
                              <span className="unreadPill">{unreadReplies} new</span>
                            )}
                          </span>
                          <span className="moveArrow" aria-hidden="true">
                            →
                          </span>
                        </button>
                      )}
                      {sent && !finished(sent) && (
                        <button className="moveTile" onClick={() => go('share')}>
                          <span className="moveIcon" aria-hidden="true">
                            🔗
                          </span>
                          <span>View my sent link</span>
                          <span className="moveArrow" aria-hidden="true">
                            →
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {!canPlayAgain && screen === 'mutual' && pair && (outgoing || ownReply) && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    const rival = outgoing ? pair.replyName || pair.target || '' : pair.name
                    if (scan) next('challenge', rival)
                    else {
                      setRematchTarget(
                        rival && !['Someone', 'Challenger', 'AI Chatbot'].includes(rival)
                          ? rival
                          : '',
                      )
                      again()
                    }
                  }}
                >
                  {scan ? 'Create a rematch link' : 'Boop for a rematch'}
                </button>
              )}
              {!canPlayAgain && screen === 'mutual' && challengeCount > 0 && (
                <button className="textLink" onClick={openChallenges}>
                  ← My challenges ({challengeCount})
                </button>
              )}
              {!canPlayAgain &&
                screen !== 'loading' &&
                screen !== 'mail' &&
                !(publicHandle && cert) &&
                (scan && !['result', 'mutual'].includes(screen) ? (
                  <button
                    className="textLink"
                    onClick={() => go(screen !== 'challenges' && pair ? 'mutual' : 'result')}
                  >
                    {screen !== 'challenges' && pair && outgoing
                      ? 'View challenge reply'
                      : '← Back to results'}
                  </button>
                ) : (
                  <button className="textLink" onClick={again}>
                    Play solo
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
              {!existingKey && !stats?.demo && (
                <button className="syncBtn" disabled={busy} onClick={() => void press('get')}>
                  Use an existing passkey
                </button>
              )}
              {scan && !invited && !joiningGroup && !partner && (
                <button
                  type="button"
                  className="resumeBtn"
                  disabled={busy}
                  onClick={() => {
                    go(cert ? 'certificate' : 'result')
                    play('select')
                  }}
                >
                  {cert ? 'My Certificate (@' + cert.handle + ') →' : 'Resume my boop →'}
                </button>
              )}
              {challengeCount > 0 && !invited && !joiningGroup && !partner && (
                <button
                  type="button"
                  className="challengesBtn"
                  disabled={busy}
                  onClick={openChallenges}
                >
                  My challenges ({challengeCount})
                  {unreadReplies > 0 && <span className="unreadPill">{unreadReplies} new</span>}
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
              {!guide && (
                <button type="button" className="textLink" onClick={openGuide}>
                  How to play →
                </button>
              )}
            </div>
          )}
        </footer>
      )}
      {ping && !guide && (
        <Ping
          duel={pingDuel}
          error={awaitingReply ? undefined : currentLink?.error}
          retry={openPing}
          close={() => setPing(false)}
        />
      )}
      {replyToast && !guide && (
        <div className="replyToast" role="status" aria-live="polite">
          <span>
            {replyToast.note
              ? 'A bot replied to your challenge!'
              : `${replyToast.replyName || replyToast.target || 'Someone'} booped back!`}
          </span>
          <button
            type="button"
            className="toastView"
            onClick={() => {
              const target = replyToast
              setReplyToast(null)
              send(target)
              markSeen(target.id)
              match(target)
              go('mutual')
              play('select')
            }}
          >
            View
          </button>
          <button
            type="button"
            className="toastDismiss"
            aria-label="Dismiss notification"
            onClick={() => setReplyToast(null)}
          >
            ✕
          </button>
        </div>
      )}
      {verificationError && (
        <Modal close={() => setVerificationError(undefined)}>
          <h2 id="dialog-title">Boop didn’t count</h2>
          <p className="error" role="alert">
            {verificationError.message}
          </p>
          <button className="primary" onClick={() => void press(verificationError.mode)}>
            Try again
          </button>
          {!stats?.demo && !existingKey && verificationError.mode !== 'get' && (
            <button className="secondary" onClick={() => void press('get')}>
              Use an existing passkey
            </button>
          )}
          <small>
            Passkeys only confirm your tap — no account, password or biometrics are stored.
          </small>
          <button className="textLink" onClick={() => setVerificationError(undefined)}>
            Back to game
          </button>
        </Modal>
      )}
      {modal === 'about' && <About demo={!!stats?.demo} onGuide={openGuide} close={close} />}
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
