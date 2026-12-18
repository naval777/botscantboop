export const toys = {
  cat: { name: 'Cat Nose', prompt: "Boop the cat's nose!", object: "cat's nose" },
  bell: { name: 'Brass Bell', prompt: 'Ring the bell!', object: 'brass bell' },
  arcade: { name: 'Big Red', prompt: 'Mash the button!', object: 'big red button' },
  stamp: { name: 'Deli Stamp', prompt: 'Slam the stamp!', object: 'deli stamp' },
  santa: { name: 'Santa', prompt: "Ho-ho-boop Santa's nose!", object: "Santa's nose" },
}
export type Style = keyof typeof toys
export const baseStyles: Style[] = ['cat', 'bell', 'arcade', 'stamp']
export const styles = Object.keys(toys) as Style[]

export type Boop = { number: number; ms: number; time: number; style: Style }
export type Duel = {
  id: string
  name: string
  greeting?: string
  sender: Boop
  reply?: Boop
  note?: string
}
export type GroupEntry = {
  name: string
  style: Style
  ms: number
  time: number
  kind: 'boop' | 'bot'
  note?: string
}
export type GroupRollCall = {
  id: string
  title: string
  hostName: string
  greeting?: string
  style: Style
  createdAt: number
  expiresAt: number
  entries: GroupEntry[]
}
export type Certificate = {
  handle: string
  time: number
  style: Style
  did?: string
  profileUrl?: string
  totalBoops?: number
  bestReflexMs?: number
  createdAt?: number
}

export function isHolidaySeason(now = Date.now()): boolean {
  const d = new Date(now)
  const month = d.getMonth() // 0 = Jan, 11 = Dec
  const day = d.getDate()
  return (month === 11 && day >= 19) || (month === 0 && day <= 5)
}

export function isNewYearPhase(now = Date.now()): boolean {
  const d = new Date(now)
  const month = d.getMonth()
  const day = d.getDate()
  return (month === 11 && day >= 27) || (month === 0 && day <= 5)
}

export const holidayGreetings = [
  'Merry Christmas — 100% human, zero AI slop!',
  'Happy 2027 — still made of meat!',
  'Out of Office. Gone booping.',
  'Warm holiday wishes from a real finger!',
]

export const reserved = new Set(
  'admin administrator postmaster hostmaster webmaster abuse security noc ssl ssladmin certmaster root www api app mail smtp imap pop mx ns1 ns2 dns cdn static assets status mta-sts _dmarc b c g p s claim settings auth login support help legal privacy terms well-known info marketing sales news usenet uucp ftp contact owner og how-it-works'.split(
    ' ',
  ),
)
export function handleError(handle: string) {
  if (reserved.has(handle)) return 'That name is reserved. Try another one.'
  if (!/^[a-z0-9]([a-z0-9-]{0,22}[a-z0-9])?$/.test(handle) || handle.startsWith('xn--'))
    return 'Use 1–24 letters, numbers or internal hyphens.'
}

export const grades = ['Prime Cut', 'Pantry Temp', 'Questionable', 'Check the Date']
export function freshness(time: number, now = Date.now()) {
  const days = (now - time) / 86400000
  return days < 1 ? 0 : days < 7 ? 1 : days < 30 ? 2 : 3
}

export function normalizeProfileUrl(raw: string): { url?: string; error?: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { url: '' }
  if (trimmed.length > 200 || /[\u0000-\u001F\u007F\s]/.test(trimmed)) {
    return { error: 'Enter a valid https:// profile URL (max 200 characters).' }
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { error: 'Enter a full https:// profile URL (e.g. https://gravatar.com/you).' }
  }
  if (parsed.protocol !== 'https:') {
    return { error: 'Profile URL must start with https://.' }
  }
  if (parsed.username || parsed.password) {
    return { error: 'Profile URL cannot include embedded credentials.' }
  }
  const host = parsed.hostname.toLowerCase()
  if (
    !host.includes('.') ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === 'botscantboop.com' ||
    host.endsWith('.botscantboop.com') ||
    host === 'ismadeofmeat.com' ||
    host.endsWith('.ismadeofmeat.com') ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.includes(':')
  ) {
    return { error: 'Use a public external profile domain (e.g. x.com, mastodon.social, gravatar.com).' }
  }
  return { url: parsed.href }
}

export function formatProfileUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./i, '')
    const path = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '')
    return host + path
  } catch {
    return url
  }
}
