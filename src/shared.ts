export const toys = {
  cat: { name: 'Cat Nose', prompt: "Boop the cat's nose!", object: "cat's nose" },
  bell: { name: 'Brass Bell', prompt: 'Ring the bell!', object: 'brass bell' },
  arcade: { name: 'Big Red', prompt: 'Mash the button!', object: 'big red button' },
  stamp: { name: 'Deli Stamp', prompt: 'Slam the stamp!', object: 'deli stamp' },
}
export type Style = keyof typeof toys
export const styles = Object.keys(toys) as Style[]
export type Boop = { number: number; ms: number; time: number; style: Style }
export type Duel = { id: string; name: string; sender: Boop; reply?: Boop; note?: string }
export type Certificate = { handle: string; time: number; style: Style; did?: string }
export const reserved = new Set(
  'admin administrator postmaster hostmaster webmaster abuse security noc ssl ssladmin certmaster root www api app mail smtp imap pop mx ns1 ns2 dns cdn static assets status mta-sts _dmarc b c g p s claim settings auth login support help legal privacy terms well-known info marketing sales news usenet uucp ftp contact owner og'.split(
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
