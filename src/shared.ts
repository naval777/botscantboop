export const toys = {
  cat: { name: 'Cat Nose', prompt: "Tap the cat's nose!", object: "cat's nose" },
  bell: { name: 'Brass Bell', prompt: 'Ring the bell!', object: 'brass bell' },
  arcade: { name: 'Big Red', prompt: 'Mash the button!', object: 'big red button' },
  stamp: { name: 'Deli Stamp', prompt: 'Slam the stamp!', object: 'deli stamp' },
  santa: { name: 'Santa', prompt: "Tap Santa's nose!", object: "Santa's nose" },
}
export type Style = keyof typeof toys
export const baseStyles: Style[] = ['cat', 'bell', 'arcade', 'stamp']
export const styles = Object.keys(toys) as Style[]

// Preserve millisecond differences between players while showing seconds.
export function boopTime(ms: number) {
  return ms / 1000 + ' s'
}

export type Boop = { number: number; ms: number; time: number; style: Style }
export const stationery = {
  sky: {
    label: 'Hello',
    title: 'Just a little hello',
    wish: 'Saw this little face and thought of you.',
  },
  birthday: {
    label: 'Birthday',
    title: 'Happy birthday!',
    wish: 'Save me a slice. I’ll bring the terrible singing.',
  },
  moon: {
    label: 'Love',
    title: 'To the moon & back',
    wish: 'Of all the people in this universe, you’re my favorite.',
  },
  snow: {
    label: 'Holiday',
    title: 'Warm wishes',
    wish: 'Wish we could share a blanket and a mug of cocoa. Happy holidays!',
  },
}
export type Design = keyof typeof stationery
export type GreetingCard = { design: Design; to: string }
export const noteLimit = 160
export function cardText(value: unknown, limit: number) {
  return typeof value === 'string'
    ? value
        .replace(/[\s\u0000-\u001F\u007F]+/g, ' ')
        .trim()
        .slice(0, limit)
    : ''
}
// Keep short paragraphs while reserving room for the salutation and signature.
export function cardMessage(value: unknown) {
  if (typeof value !== 'string') return ''
  return value
    .slice(0, noteLimit)
    .trim()
    .split(/\r?\n/)
    .map((line, i) => (i === 0 ? '' : i <= 3 ? '\n' : ' ') + cardText(line, noteLimit))
    .join('')
}
export type Duel = {
  card?: GreetingCard
  id: string
  name: string
  target?: string
  greeting?: string
  sender: Boop
  reply?: Boop
  replyName?: string
  note?: string
  createdAt?: number
  expires?: number
  mine?: boolean
}

export function timeLeft(expires: number, now = Date.now()): string {
  const left = expires - now
  if (left <= 0) return 'Expired'
  const day = 86_400_000
  const hour = 3_600_000
  const min = 60_000
  if (left >= day) {
    const days = Math.floor(left / day)
    const hours = Math.floor((left % day) / hour)
    return hours > 0 ? `${days}d ${hours}h left` : `${days}d left`
  }
  if (left >= hour) {
    const hours = Math.floor(left / hour)
    const mins = Math.floor((left % hour) / min)
    return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`
  }
  const mins = Math.max(1, Math.ceil(left / min))
  return `${mins}m left`
}

export const challengeTaunts = [
  'Bet you can’t beat my time!',
  'Prove you’re not a bot.',
  'Fastest finger wins.',
  'My cat could boop faster.',
]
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
  'Merry Christmas! Can you beat my boop?',
  'Happy 2027 — still made of meat!',
  'Out of Office. Gone booping.',
  'Warm wishes from the boop department!',
]

export const reserved = new Set(
  'admin administrator postmaster hostmaster webmaster abuse security noc ssl ssladmin certmaster root www api app mail smtp imap pop mx ns1 ns2 dns cdn static assets status mta-sts _dmarc b c g p s claim settings auth login support help legal privacy terms well-known info marketing sales news usenet uucp ftp contact owner og how-it-works'.split(
    ' ',
  ),
)
export function handleError(handle: string) {
  if (reserved.has(handle)) return 'That name is reserved. Try another one.'
  if (!/^[a-z0-9]([a-z0-9-]{0,22}[a-z0-9])?$/.test(handle) || handle.startsWith('xn--'))
    return 'Use 1–24 letters or numbers. Hyphens can go in the middle.'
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
    return { error: 'Remove the username or password from the link.' }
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
    return { error: 'Use a public profile link, like https://gravatar.com/you.' }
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
