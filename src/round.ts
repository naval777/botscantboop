import { styles, type Style } from './shared'

export type Score = { style: Style; ms: number }
export type Round = { previous?: number; collected: Style[] }

export function collection(): Style[] {
  try {
    const saved = JSON.parse(localStorage.getItem('boopedToys') || '[]')
    return Array.isArray(saved) ? styles.filter((s) => saved.includes(s)) : []
  } catch {
    return []
  }
}

export function finish({ style, ms }: Score, demo: boolean): Round {
  const collected = collection()
  if (!collected.includes(style)) collected.push(style)
  const key = demo ? 'demoBest' : 'passkeyBest'
  const previous = Number(localStorage.getItem(key)) || undefined
  try {
    localStorage.setItem('boopedToys', JSON.stringify(collected))
    localStorage.setItem(key, String(Math.min(previous ?? ms, ms)))
  } catch {
    // A verified boop still counts when storage is full.
  }
  return { previous, collected }
}
