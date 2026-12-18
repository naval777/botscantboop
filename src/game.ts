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
  type GroupRollCall,
  type Style,
} from './shared'

export type Scan = {
  token: string
  boop: Boop
  cert: Certificate | null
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
export const device =
  localStorage.getItem('device') || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
localStorage.setItem('device', device)

export async function api<T>(path: string, data?: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (data) headers['Content-Type'] = 'application/json'
  const res = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers,
    body: JSON.stringify(data),
  })
  if (!res.headers.get('Content-Type')?.includes('application/json'))
    throw Error('The probes lost the signal. Try again.')
  const body = (await res.json()) as T & { error?: string }
  if (!res.ok) throw Error(body.error || 'Please try again.')
  return body
}

let challengeToken = ''
let resetCheck: (() => void) | undefined
type Turnstile = { render: (el: string, options: object) => string; reset: (id: string) => void }
export function prepareCheck(sitekey: string, force = false) {
  if (document.querySelector('#turnstile') || (!force && localStorage.getItem('passkey'))) return
  const div = document.createElement('div')
  div.id = 'turnstile'
  document.body.appendChild(div)
  const script = document.createElement('script')
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  script.onload = () => {
    const check = (window as unknown as { turnstile: Turnstile }).turnstile
    const id = check.render('#turnstile', {
      sitekey,
      callback: (token: string) => (challengeToken = token),
      'expired-callback': () => check.reset(id),
    })
    resetCheck = () => {
      challengeToken = ''
      check.reset(id)
    }
  }
  document.head.appendChild(script)
}

export async function boop(
  style: Style,
  ms: number,
  stats: Stats,
  duel?: string,
  mode: 'auto' | 'get' = 'auto',
  group?: string,
  name?: string,
) {
  const data = { style, ms, device, duel, group, name }
  if (stats.demo) {
    const result = await api<Scan>('boop', data)
    saveSessionToken(result.token)
    return result
  }
  if (!window.PublicKeyCredential) throw Error('Open in a browser with passkey support to play.')
  const hint = localStorage.getItem('passkey')
  if (mode !== 'get' && !hint && stats.siteKey && !challengeToken) {
    prepareCheck(stats.siteKey, true)
    throw Error('Still warming up the scanner. Try again in a moment.')
  }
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
      if (stats.siteKey) prepareCheck(stats.siteKey, true)
    }
    const response =
      opts.kind === 'create'
        ? await startRegistration({ optionsJSON: opts.options })
        : await startAuthentication({ optionsJSON: opts.options })
    const result = await api<Scan>('boop', { ...data, id: opts.id, response })
    localStorage.setItem('passkey', response.id)
    saveSessionToken(result.token)
    return result
  } catch (e) {
    resetCheck?.()
    if (hint && e instanceof Error && /unknown passkey|registration check/i.test(e.message)) {
      localStorage.removeItem('passkey')
      if (stats.siteKey) prepareCheck(stats.siteKey, true)
    }
    if (e instanceof Error && e.name === 'NotAllowedError')
      throw Error(
        mode === 'get'
          ? 'No synced passkey selected. Boop the toy to create one!'
          : 'Scan canceled. Boop again whenever you’re ready.',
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
export const seconds = (ms: number) => (ms / 1000).toFixed(2) + 's'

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
    return `Expires to Check the Date in ${days}d`
  }
  return 'Past its date — boop to refresh'
}

export function reflexTier(ms: number) {
  if (ms < 1000) return 'Lightning Paw'
  if (ms < 2500) return 'Crisp Reflex'
  if (ms < 5000) return 'Steady Booper'
  return 'Deep Thinker'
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
