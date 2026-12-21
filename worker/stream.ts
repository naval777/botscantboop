import type { Boop, Duel, GroupEntry, GroupRollCall, Style } from '../src/shared.ts'
import { reject, type Ctx } from './types.ts'

export type DuelRow = {
  card: string | null
  id: string
  name: string
  target?: string | null
  greeting: string | null
  sender: string
  reply: string | null
  reply_name?: string | null
  note: string | null
  created_at?: number
  expires?: number
}

export const DUEL_COLUMNS =
  'id, name, target, greeting, card, sender, reply, reply_name, note, created_at, expires'

type GroupRow = {
  id: string
  title: string
  host_name: string
  greeting: string | null
  style: string
  expires: number
  created_at: number
}

type GroupEntryRow = {
  name: string
  style: string
  ms: number
  time: number
  kind: string
  note: string | null
}

type DuelListener = (duel: Duel | null) => void
type GroupListener = (group: GroupRollCall) => void

const ID_RE = /^[a-z0-9]{6,32}$/i
const POLL_INTERVAL_MS = 1_500
const GROUP_POLL_INTERVAL_MS = 2_000
const HEARTBEAT_INTERVAL_MS = 15_000
const MAX_STREAM_LIFETIME_MS = 45_000

const SSE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
}

const listenersByDuel = new Map<string, Set<DuelListener>>()
const listenersByGroup = new Map<string, Set<GroupListener>>()
const encoder = new TextEncoder()

const isFinished = (duel: Duel): boolean => Boolean(duel.reply || duel.note)

function subscribeDuel(id: string, listener: DuelListener): () => void {
  let listeners = listenersByDuel.get(id)
  if (!listeners) {
    listeners = new Set()
    listenersByDuel.set(id, listeners)
  }
  listeners.add(listener)

  return () => {
    const current = listenersByDuel.get(id)
    if (!current) return
    current.delete(listener)
    if (current.size === 0) {
      listenersByDuel.delete(id)
    }
  }
}

export function publishDuelUpdate(duel: Duel): void {
  const listeners = listenersByDuel.get(duel.id)
  if (!listeners || listeners.size === 0) return

  for (const listener of [...listeners]) {
    try {
      listener(duel)
    } catch {
      // Never allow a single broken/closed stream listener to disrupt other subscribers.
    }
  }
}

export function publishDuelExpired(id: string): void {
  const listeners = listenersByDuel.get(id)
  if (!listeners || listeners.size === 0) return

  for (const listener of [...listeners]) {
    try {
      listener(null)
    } catch {
      // Never allow a single broken/closed stream listener to disrupt other subscribers.
    }
  }
}

function subscribeGroup(id: string, listener: GroupListener): () => void {
  let listeners = listenersByGroup.get(id)
  if (!listeners) {
    listeners = new Set()
    listenersByGroup.set(id, listeners)
  }
  listeners.add(listener)

  return () => {
    const current = listenersByGroup.get(id)
    if (!current) return
    current.delete(listener)
    if (current.size === 0) {
      listenersByGroup.delete(id)
    }
  }
}

export function publishGroupUpdate(group: GroupRollCall): void {
  const listeners = listenersByGroup.get(group.id)
  if (!listeners || listeners.size === 0) return

  for (const listener of [...listeners]) {
    try {
      listener(group)
    } catch {
      // Never allow a single broken/closed stream listener to disrupt other subscribers.
    }
  }
}

export function readDuel(row: DuelRow): Duel {
  return {
    id: row.id,
    name: row.name,
    ...(row.target ? { target: row.target } : {}),
    ...(row.card ? { card: JSON.parse(row.card) } : {}),
    ...(row.greeting ? { greeting: row.greeting } : {}),
    sender: JSON.parse(row.sender) as Boop,
    ...(row.reply ? { reply: JSON.parse(row.reply) as Boop } : {}),
    ...(row.reply_name ? { replyName: row.reply_name } : {}),
    ...(row.note ? { note: row.note } : {}),
    ...(row.created_at ? { createdAt: row.created_at } : {}),
    ...(row.expires ? { expires: row.expires } : {}),
  }
}

export async function loadDuel(
  db: D1Database,
  id: string,
  now = Date.now(),
  viewerOwner?: string,
): Promise<Duel | null> {
  if (!ID_RE.test(id)) return null

  const row = await db
    .prepare(`SELECT ${DUEL_COLUMNS}, owner FROM duels WHERE id = ? AND expires > ?`)
    .bind(id, now)
    .first<DuelRow & { owner?: string }>()

  if (!row) return null

  try {
    const duel = readDuel(row)
    if (viewerOwner && row.owner === viewerOwner) {
      duel.mine = true
    }
    return duel
  } catch {
    return null
  }
}

export async function loadOwnerGroups(
  db: D1Database,
  owner: string,
  now = Date.now(),
): Promise<GroupRollCall[]> {
  const res = await db
    .prepare(
      `SELECT g.id FROM groups g
       WHERE g.expires > ?
         AND (g.owner = ? OR EXISTS (SELECT 1 FROM group_entries ge WHERE ge.group_id = g.id AND ge.owner = ?))
       ORDER BY g.created_at DESC
       LIMIT 20`,
    )
    .bind(now, owner, owner)
    .all<{ id: string }>()

  const groups: GroupRollCall[] = []
  for (const row of res.results || []) {
    const g = await loadGroup(db, row.id, now)
    if (g) groups.push(g)
  }
  return groups
}

export async function loadGroupsByIds(
  db: D1Database,
  ids: string[],
  now = Date.now(),
): Promise<GroupRollCall[]> {
  const valid = [...new Set(ids.filter((id) => ID_RE.test(id)))].slice(0, 20)
  const groups: GroupRollCall[] = []
  for (const id of valid) {
    const g = await loadGroup(db, id, now)
    if (g) groups.push(g)
  }
  return groups
}

export async function loadOwnerDuels(
  db: D1Database,
  owner: string,
  now = Date.now(),
): Promise<{ sent: Duel[]; received: Duel[] }> {
  const [sentRes, receivedRes] = await db.batch<DuelRow>([
    db
      .prepare(
        `SELECT ${DUEL_COLUMNS} FROM duels WHERE owner = ? AND expires > ? ORDER BY created_at DESC LIMIT 30`,
      )
      .bind(owner, now),
    db
      .prepare(
        `SELECT ${DUEL_COLUMNS} FROM duels WHERE reply_owner = ? AND expires > ? ORDER BY created_at DESC LIMIT 30`,
      )
      .bind(owner, now),
  ])

  const parseRows = (rows: DuelRow[] | undefined) => {
    const out: Duel[] = []
    for (const row of rows || []) {
      try {
        out.push(readDuel(row))
      } catch {
        // Ignore malformed legacy rows.
      }
    }
    return out
  }

  return {
    sent: parseRows(sentRes.results),
    received: parseRows(receivedRes.results),
  }
}

export async function loadDuelsByIds(
  db: D1Database,
  ids: string[],
  now = Date.now(),
): Promise<Duel[]> {
  const valid = [...new Set(ids.filter((id) => ID_RE.test(id)))].slice(0, 25)
  if (valid.length === 0) return []
  const placeholders = valid.map(() => '?').join(', ')
  const res = await db
    .prepare(
      `SELECT ${DUEL_COLUMNS} FROM duels WHERE id IN (${placeholders}) AND expires > ? ORDER BY created_at DESC`,
    )
    .bind(...valid, now)
    .all<DuelRow>()

  const out: Duel[] = []
  for (const row of res.results || []) {
    try {
      out.push(readDuel(row))
    } catch {
      // Ignore malformed rows.
    }
  }
  return out
}

export async function loadGroup(
  db: D1Database,
  id: string,
  now = Date.now(),
): Promise<GroupRollCall | null> {
  if (!ID_RE.test(id)) return null

  const row = await db
    .prepare(
      'SELECT id, title, host_name, greeting, style, expires, created_at FROM groups WHERE id = ? AND expires > ?',
    )
    .bind(id, now)
    .first<GroupRow>()

  if (!row) return null

  const entryResult = await db
    .prepare(
      "SELECT name, style, ms, time, kind, note FROM group_entries WHERE group_id = ? ORDER BY CASE WHEN kind = 'boop' THEN 0 ELSE 1 END, ms ASC, time ASC LIMIT 30",
    )
    .bind(row.id)
    .all<GroupEntryRow>()

  const entries: GroupEntry[] = (entryResult.results || []).map((entry) => ({
    name: entry.name,
    style: entry.style as Style,
    ms: entry.ms,
    time: entry.time,
    kind: entry.kind === 'bot' ? 'bot' : 'boop',
    ...(entry.note ? { note: entry.note } : {}),
  }))

  return {
    id: row.id,
    title: row.title,
    hostName: row.host_name,
    ...(row.greeting ? { greeting: row.greeting } : {}),
    style: row.style as Style,
    createdAt: row.created_at,
    expiresAt: row.expires,
    entries,
  }
}

export async function streamDuel(c: Ctx, id: string): Promise<Response> {
  const initial = await loadDuel(c.env.DB, id)
  if (!initial) {
    reject('This boop has drifted out of orbit. Links last seven days.', 404)
  }

  const duelId = initial.id
  let cleanupStream: (() => void) | undefined

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false
      let inFlight = false
      let unsubscribe: (() => void) | undefined
      let pollTimer: ReturnType<typeof setInterval> | undefined
      let heartbeatTimer: ReturnType<typeof setInterval> | undefined
      let lifetimeTimer: ReturnType<typeof setTimeout> | undefined
      let abortHandler: (() => void) | undefined

      const cleanup = (closeController = false) => {
        if (closed) return
        closed = true

        if (pollTimer !== undefined) {
          clearInterval(pollTimer)
          pollTimer = undefined
        }
        if (heartbeatTimer !== undefined) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = undefined
        }
        if (lifetimeTimer !== undefined) {
          clearTimeout(lifetimeTimer)
          lifetimeTimer = undefined
        }
        if (unsubscribe) {
          unsubscribe()
          unsubscribe = undefined
        }
        if (abortHandler) {
          c.req.raw.signal.removeEventListener('abort', abortHandler)
          abortHandler = undefined
        }
        if (closeController) {
          try {
            controller.close()
          } catch {
            // Stream may already be closed or cancelled.
          }
        }
      }

      cleanupStream = () => cleanup(false)

      const send = (chunk: string): boolean => {
        if (closed) return false
        try {
          controller.enqueue(encoder.encode(chunk))
          return true
        } catch {
          cleanup(false)
          return false
        }
      }

      if (c.req.raw.signal.aborted) {
        cleanup(true)
        return
      }

      if (!send('retry: 1500\n\n')) {
        return
      }

      if (isFinished(initial)) {
        send(`data: ${JSON.stringify(initial)}\n\n`)
        cleanup(true)
        return
      }

      const pushDuel = (duel: Duel | null) => {
        if (closed) return
        if (!duel) {
          send('event: expired\ndata: {}\n\n')
          cleanup(true)
          return
        }
        if (!send(`data: ${JSON.stringify(duel)}\n\n`)) return
        if (isFinished(duel)) {
          cleanup(true)
        }
      }

      unsubscribe = subscribeDuel(duelId, pushDuel)

      pollTimer = setInterval(async () => {
        if (closed || inFlight) return
        inFlight = true
        try {
          const latest = await loadDuel(c.env.DB, duelId)
          if (closed) return
          if (!latest) {
            send('event: expired\ndata: {}\n\n')
            cleanup(true)
            return
          }
          if (isFinished(latest)) {
            pushDuel(latest)
          }
        } catch {
          // Ignore transient D1 read failure; next tick or EventSource reconnect will retry.
        } finally {
          inFlight = false
        }
      }, POLL_INTERVAL_MS)

      heartbeatTimer = setInterval(() => {
        send(': keepalive\n\n')
      }, HEARTBEAT_INTERVAL_MS)

      lifetimeTimer = setTimeout(() => {
        cleanup(true)
      }, MAX_STREAM_LIFETIME_MS)

      abortHandler = () => {
        cleanup(true)
      }
      c.req.raw.signal.addEventListener('abort', abortHandler, { once: true })
    },
    cancel() {
      cleanupStream?.()
    },
  })

  return new Response(stream, { headers: SSE_HEADERS })
}

export async function streamGroup(c: Ctx, id: string): Promise<Response> {
  const initial = await loadGroup(c.env.DB, id)
  if (!initial) {
    reject('This holiday roll-call drifted out of orbit. Links last seven days.', 404)
  }

  const groupId = initial.id
  let cleanupStream: (() => void) | undefined

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false
      let inFlight = false
      let lastSignature = JSON.stringify(initial.entries)
      let unsubscribe: (() => void) | undefined
      let pollTimer: ReturnType<typeof setInterval> | undefined
      let heartbeatTimer: ReturnType<typeof setInterval> | undefined
      let lifetimeTimer: ReturnType<typeof setTimeout> | undefined
      let abortHandler: (() => void) | undefined

      const cleanup = (closeController = false) => {
        if (closed) return
        closed = true

        if (pollTimer !== undefined) {
          clearInterval(pollTimer)
          pollTimer = undefined
        }
        if (heartbeatTimer !== undefined) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = undefined
        }
        if (lifetimeTimer !== undefined) {
          clearTimeout(lifetimeTimer)
          lifetimeTimer = undefined
        }
        if (unsubscribe) {
          unsubscribe()
          unsubscribe = undefined
        }
        if (abortHandler) {
          c.req.raw.signal.removeEventListener('abort', abortHandler)
          abortHandler = undefined
        }
        if (closeController) {
          try {
            controller.close()
          } catch {
            // Stream may already be closed or cancelled.
          }
        }
      }

      cleanupStream = () => cleanup(false)

      const send = (chunk: string): boolean => {
        if (closed) return false
        try {
          controller.enqueue(encoder.encode(chunk))
          return true
        } catch {
          cleanup(false)
          return false
        }
      }

      if (c.req.raw.signal.aborted) {
        cleanup(true)
        return
      }

      if (!send('retry: 1500\n\n')) {
        return
      }

      if (!send(`data: ${JSON.stringify(initial)}\n\n`)) {
        return
      }

      const pushGroup = (group: GroupRollCall) => {
        if (closed) return
        const signature = JSON.stringify(group.entries)
        if (signature === lastSignature) return
        lastSignature = signature
        send(`data: ${JSON.stringify(group)}\n\n`)
      }

      unsubscribe = subscribeGroup(groupId, pushGroup)

      pollTimer = setInterval(async () => {
        if (closed || inFlight) return
        inFlight = true
        try {
          const latest = await loadGroup(c.env.DB, groupId)
          if (closed) return
          if (!latest) {
            send('event: expired\ndata: {}\n\n')
            cleanup(true)
            return
          }
          pushGroup(latest)
        } catch {
          // Ignore transient D1 read failure; next tick or EventSource reconnect will retry.
        } finally {
          inFlight = false
        }
      }, GROUP_POLL_INTERVAL_MS)

      heartbeatTimer = setInterval(() => {
        send(': keepalive\n\n')
      }, HEARTBEAT_INTERVAL_MS)

      lifetimeTimer = setTimeout(() => {
        cleanup(true)
      }, MAX_STREAM_LIFETIME_MS)

      abortHandler = () => {
        cleanup(true)
      }
      c.req.raw.signal.addEventListener('abort', abortHandler, { once: true })
    },
    cancel() {
      cleanupStream?.()
    },
  })

  return new Response(stream, { headers: SSE_HEADERS })
}
