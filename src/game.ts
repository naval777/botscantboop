import {
  startRegistration,
  startAuthentication,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser'
import {
  isHolidaySeason,
  type Boop,
  type Certificate,
  type Duel,
  type GroupRollCall,
  type Style,
} from './shared'

export type DuelHistory = { sent: Duel[]; received: Duel[]; groups: GroupRollCall[] }

export type Scan = {
  token: string
  boop: Boop
  cert: Certificate | null
  duel?: Duel
  group?: GroupRollCall
}
export type Stats = { count: number; demo: boolean; siteKey?: string }
export const meatDomain = 'ismadeofmeat.com'
const hosted = location.hostname === meatDomain || location.hostname.endsWith('.' + meatDomain)
export const home = hosted ? 'https://botscantboop.com/' : location.origin + '/'
export const certificateLink = (handle: string) =>
  hosted || location.hostname === 'botscantboop.com'
    ? 'https://' + meatDomain + '/' + handle
    : home + 'c/' + handle
export const publicHandle = hosted
  ? location.hostname === meatDomain
    ? location.pathname.replace(/^\/+|\/+$/g, '')
    : location.hostname.split('.')[0]
  : location.pathname.match(/^\/c\/([a-z0-9-]+)\/?$/i)?.[1]
export const registry =
  hosted || location.hostname === 'botscantboop.com' ? 'https://' + meatDomain + '/' : home + 'c'
export const isRegistry = hosted ? !publicHandle : /^\/c\/?$/i.test(location.pathname)
export const duelId = location.pathname.match(/^\/b\/([a-z0-9]+)\/?$/i)?.[1]
export const groupId = location.pathname.match(/^\/g\/([a-z0-9]+)\/?$/i)?.[1]
export const isGuidePath = /^\/how-it-works\/?$/i.test(location.pathname)
export const partner = new URLSearchParams(location.search)
  .get('with')
  ?.match(/^[a-z0-9-]{1,24}$/)?.[0]
export const groupLink = (id: string) => home + 'g/' + id

export function getInitialHolidayMode() {
  const saved = localStorage.getItem('holiday')
  if (saved === '1') return true
  if (saved === '0') return false
  return isHolidaySeason()
}

export function saveSessionToken(token: string) {
  try {
    localStorage.setItem(
      'boopSession',
      JSON.stringify({ token, expires: Date.now() + 29 * 60_000 }),
    )
  } catch {
    /* Ignore storage quota issues. */
  }
}

export function loadSessionToken(): string | null {
  try {
    const raw = localStorage.getItem('boopSession')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { token?: string; expires?: number }
    if (!parsed.token || !parsed.expires || parsed.expires <= Date.now()) {
      localStorage.removeItem('boopSession')
      return null
    }
    return parsed.token
  } catch {
    return null
  }
}

export function clearSessionToken() {
  try {
    localStorage.removeItem('boopSession')
  } catch {
    /* Ignore storage errors. */
  }
}

export type TrackedDuelRef = {
  id: string
  role: 'sent' | 'received'
  expires: number
}

const TRACKED_DUELS_KEY = 'myDuels'
const TRACKED_GROUPS_KEY = 'myGroups'
const SEEN_DUELS_KEY = 'seenDuels'
const WEEK_MS = 7 * 86_400_000

export function loadTrackedDuels(now = Date.now()): TrackedDuelRef[] {
  const byId = new Map<string, TrackedDuelRef>()
  try {
    const raw = localStorage.getItem(TRACKED_DUELS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (
            item &&
            typeof item.id === 'string' &&
            (item.role === 'sent' || item.role === 'received') &&
            typeof item.expires === 'number' &&
            item.expires > now
          ) {
            byId.set(item.id, item)
          }
        }
      }
    }
    // Also pick up legacy sent:<id> keys from before myDuels existed.
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith('sent:')) continue
      const id = key.slice(5)
      const expires = Number(localStorage.getItem(key))
      if (id && expires > now && !byId.has(id)) {
        byId.set(id, { id, role: 'sent', expires })
      }
    }
  } catch {
    /* Ignore storage errors. */
  }
  return [...byId.values()].slice(0, 30)
}

export function recordTrackedDuel(duel: Duel, role: 'sent' | 'received') {
  const now = Date.now()
  const expires = duel.expires ?? now + WEEK_MS
  try {
    if (role === 'sent') {
      localStorage.setItem('sent:' + duel.id, String(expires))
    } else if (duel.reply) {
      localStorage.setItem('reply:' + duel.id, String(duel.reply.number))
    }
    const existing = loadTrackedDuels(now).filter((item) => item.id !== duel.id)
    const next = [{ id: duel.id, role, expires }, ...existing].slice(0, 30)
    localStorage.setItem(TRACKED_DUELS_KEY, JSON.stringify(next))
  } catch {
    /* Ignore storage quota errors. */
  }
}

export function pruneTrackedDuels(activeIds: Set<string>, checkedIds: Set<string>) {
  try {
    const existing = loadTrackedDuels()
    const next = existing.filter((item) => !checkedIds.has(item.id) || activeIds.has(item.id))
    localStorage.setItem(TRACKED_DUELS_KEY, JSON.stringify(next))
  } catch {
    /* Ignore storage errors. */
  }
}

export function removeTrackedDuel(id: string) {
  try {
    localStorage.removeItem('sent:' + id)
    const next = loadTrackedDuels().filter((item) => item.id !== id)
    localStorage.setItem(TRACKED_DUELS_KEY, JSON.stringify(next))
  } catch {
    /* Ignore storage errors. */
  }
}

export type TrackedGroupRef = { id: string; expires: number }

export function loadTrackedGroups(now = Date.now()): TrackedGroupRef[] {
  const byId = new Map<string, TrackedGroupRef>()
  try {
    const raw = localStorage.getItem(TRACKED_GROUPS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.id === 'string' && typeof item.expires === 'number' && item.expires > now) {
            byId.set(item.id, item)
          }
        }
      }
    }
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith('group:')) continue
      const id = key.slice(6)
      const expires = Number(localStorage.getItem(key))
      if (id && expires > now && !byId.has(id)) {
        byId.set(id, { id, expires })
      }
    }
  } catch {
    /* Ignore storage errors. */
  }
  return [...byId.values()].slice(0, 20)
}

export function recordTrackedGroup(group: GroupRollCall) {
  const now = Date.now()
  const expires = group.expiresAt || now + WEEK_MS
  try {
    localStorage.setItem('group:' + group.id, String(expires))
    const existing = loadTrackedGroups(now).filter((item) => item.id !== group.id)
    localStorage.setItem(TRACKED_GROUPS_KEY, JSON.stringify([{ id: group.id, expires }, ...existing].slice(0, 20)))
  } catch {
    /* Ignore storage quota errors. */
  }
}

export function pruneTrackedGroups(activeIds: Set<string>, checkedIds: Set<string>) {
  try {
    const existing = loadTrackedGroups()
    const next = existing.filter((item) => !checkedIds.has(item.id) || activeIds.has(item.id))
    localStorage.setItem(TRACKED_GROUPS_KEY, JSON.stringify(next))
  } catch {
    /* Ignore storage errors. */
  }
}

export function loadSeenDuels(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_DUELS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set()
  } catch {
    return new Set()
  }
}

export function markDuelSeen(id: string) {
  try {
    const seen = loadSeenDuels()
    seen.add(id)
    localStorage.setItem(SEEN_DUELS_KEY, JSON.stringify([...seen].slice(-60)))
  } catch {
    /* Ignore storage errors. */
  }
}
export const device =
  localStorage.getItem('device') || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
localStorage.setItem('device', device)

export async function api<T>(path: string, data?: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (data) headers['Content-Type'] = 'application/json'
  const res = await fetch('/api/' + path, {
    signal: AbortSignal.timeout(15000),
    method: data ? 'POST' : 'GET',
    headers,
    body: JSON.stringify(data),
  }).catch(() => {
    throw Error('Check your connection and try again.')
  })
  if (!res.headers.get('Content-Type')?.includes('application/json'))
    throw Error('Couldn’t reach the game. Try again.')
  const body = (await res.json()) as T & { error?: string }
  if (!res.ok) throw Error(body.error || 'Please try again.')
  return body
}

type Turnstile = {
  render: (el: HTMLElement, options: object) => string
  remove: (id: string) => void
}
let check: { token: Promise<string>; remove: () => void } | undefined
const unavailable = 'Couldn’t load the passkey check. Try again.'

// Prepare Turnstile before the tap for players who need a new passkey. A failed load must
// be removable so the next attempt can create a fresh widget and script.
export function prepareCheck(sitekey: string) {
  if (check || localStorage.getItem('passkey')) return
  const div = document.createElement('div')
  const script = document.createElement('script')
  let id: string | undefined
  let disposed = false
  const widget = () => (window as unknown as { turnstile?: Turnstile }).turnstile
  const token = new Promise<string>((resolve, reject) => {
    const fail = () => reject(Error(unavailable))
    const render = () => {
      if (disposed) return
      try {
        id = widget()!.render(div, {
          sitekey,
          callback: resolve,
          'error-callback': fail,
          'expired-callback': clearCheck,
          'timeout-callback': fail,
        })
      } catch {
        fail()
      }
    }
    document.body.appendChild(div)
    if (widget()) render()
    else {
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.onload = render
      script.onerror = fail
      document.head.appendChild(script)
    }
  })
  // The player may still be reading the passkey explanation.
  void token.catch(() => {})
  check = {
    token,
    remove() {
      disposed = true
      if (id) widget()?.remove(id)
      script.remove()
      div.remove()
    },
  }
}

export function clearCheck() {
  const previous = check
  check = undefined
  previous?.remove()
}

async function registrationCheck(sitekey: string) {
  prepareCheck(sitekey)
  let timeout: number | undefined
  try {
    return await Promise.race([
      check!.token,
      new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(Error(unavailable)), 8000)
      }),
    ])
  } finally {
    window.clearTimeout(timeout)
    clearCheck()
  }
}

export async function boop(
  data: { style: Style; duel?: string; group?: string; name?: string },
  stats: Stats,
  mode: 'auto' | 'get',
  started: number,
  onConfirmed: () => void,
) {
  if (stats.demo) {
    const result = await api<Scan>('boop', { ...data, device, ms: 1500 })
    saveSessionToken(result.token)
    return result
  }
  if (!window.PublicKeyCredential) throw Error('Open in a browser with passkey support to play.')
  const hint = localStorage.getItem('passkey')
  const challengeToken =
    mode !== 'get' && !hint && stats.siteKey ? await registrationCheck(stats.siteKey) : undefined
  type Options = { id: string } & (
    | { kind: 'create'; options: PublicKeyCredentialCreationOptionsJSON }
    | { kind: 'get'; options: PublicKeyCredentialRequestOptionsJSON }
  )
  try {
    const opts = await api<Options>('options', {
      hint: hint || undefined,
      turnstile: challengeToken || undefined,
      mode,
    })
    if (opts.kind === 'create' && hint) {
      localStorage.removeItem('passkey')
    }
    const response =
      opts.kind === 'create'
        ? await startRegistration({ optionsJSON: opts.options })
        : await startAuthentication({ optionsJSON: opts.options })
    // Time the tap through the device prompt, excluding the score submission.
    const ms = Math.max(1, Math.round(performance.now() - started))
    onConfirmed()
    const result = await api<Scan>('boop', { ...data, device, ms, id: opts.id, response })
    localStorage.setItem('passkey', response.id)
    saveSessionToken(result.token)
    return result
  } catch (e) {
    if (hint && e instanceof Error && /unknown passkey|registration check/i.test(e.message)) {
      localStorage.removeItem('passkey')
    }
    if (e instanceof Error && e.name === 'NotAllowedError')
      throw Error(
        mode === 'get'
          ? 'No passkey selected. Try again or tap the toy to create one.'
          : 'Passkey check canceled. No score was saved.',
      )
    throw e
  }
}

export function ago(time: number, now = Date.now()) {
  const secs = Math.max(0, Math.floor((now - time) / 1000))
  if (secs < 5) return 'just now'
  if (secs < 60) return secs + 's ago'
  if (secs < 3600) return Math.floor(secs / 60) + 'm ago'
  if (secs < 86400) return Math.floor(secs / 3600) + 'h ago'
  return Math.floor(secs / 86400) + 'd ago'
}

export function freshnessCountdown(time: number, now = Date.now()) {
  const age = Math.max(0, now - time)
  const day = 86_400_000
  const hour = 3_600_000
  if (age < day) {
    const left = day - age
    const hrs = Math.floor(left / hour)
    const mins = Math.max(1, Math.ceil((left % hour) / 60_000))
    return hrs >= 1 ? `Stays Prime Cut for ${hrs}h` : `Stays Prime Cut for ${mins}m`
  }
  if (age < 7 * day) {
    const days = Math.max(1, Math.ceil((7 * day - age) / day))
    return `Turns Questionable in ${days}d`
  }
  if (age < 30 * day) {
    const days = Math.max(1, Math.ceil((30 * day - age) / day))
    return `Turns “Check the Date” in ${days}d`
  }
  return 'Boop again to make it fresh'
}

let audio: AudioContext | undefined
export function play(kind: Style | 'select' | 'copy' | 'win' | 'bot' | 'pair') {
  if (localStorage.getItem('mute') || !window.AudioContext) return
  const ctx = (audio ??= new AudioContext())
  void ctx.resume()
  function tone(
    start: number,
    end: number,
    length: number,
    delay = 0,
    type: OscillatorType = 'sine',
    volume = 0.12,
  ) {
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(start, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + length)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + length)
  }
  switch (kind) {
    case 'cat':
      tone(330, 990, 0.21, 0, 'triangle', 0.22)
      tone(820, 570, 0.22, 0.117, 'triangle')
      break
    case 'bell':
      ;[880, 1320, 1781, 2622].forEach((f, i) =>
        tone(f, f, 1.6 - i * 0.27, 0, 'sine', 0.14 / (i + 1)),
      )
      break
    case 'arcade':
      tone(165, 520, 0.21, 0, 'square', 0.08)
      tone(660, 1320, 0.23, 0.07, 'square', 0.05)
      break
    case 'stamp':
      tone(104, 41, 0.22, 0, 'triangle', 0.36)
      tone(365, 62, 0.16, 0.07, 'sawtooth', 0.08)
      break
    case 'santa':
      // Bright sleigh-bell jingle + jolly "Ho-ho!" bounce
      ;[1046, 1318, 1568, 2093].forEach((f, i) => tone(f, f * 1.01, 0.42, i * 0.045, 'sine', 0.1))
      tone(210, 175, 0.15, 0.04, 'triangle', 0.22)
      tone(235, 190, 0.18, 0.19, 'triangle', 0.2)
      break
    case 'select':
      tone(580, 800, 0.12, 0, 'triangle')
      break
    case 'copy':
      tone(740, 980, 0.09, 0, 'triangle', 0.11)
      tone(980, 1320, 0.14, 0.065, 'triangle', 0.11)
      break
    case 'bot':
      tone(580, 410, 0.14, 0, 'square', 0.05)
      tone(380, 240, 0.23, 0.1, 'square', 0.05)
      break
    default:
      tone(145, 46, 0.24, 0, 'triangle', 0.29)
      ;(kind === 'pair' ? [440, 660, 880, 1108, 1320, 1760] : [523, 659, 784, 1046]).forEach(
        (f, i) => tone(f, f, 0.39, i * 0.072, 'triangle', 0.15),
      )
  }
}
