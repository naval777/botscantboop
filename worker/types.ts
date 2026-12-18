import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'

export type Env = {
  Bindings: {
    DB: D1Database
    ASSETS: Fetcher
    PASSKEYS?: string
    TURNSTILE_SECRET?: string
    TURNSTILE_SITE_KEY?: string
    ACTION_DOMAIN?: string
    TROPHY_DOMAIN?: string
  }
  Variables: {
    demo: boolean
    local: boolean
    actionDomain: string
    trophyDomain: string
  }
}

export type Ctx = Context<Env>
export type StatusCode = 400 | 401 | 403 | 404 | 409 | 429 | 503

export const DAY_MS = 86_400_000
export const HOUR_MS = 3_600_000
export const SESSION_TTL_MS = 30 * 60_000
export const CHALLENGE_TTL_MS = 3 * 60_000
export const DUEL_TTL_MS = 7 * DAY_MS
export const DEMO_OFFSET = 14_892

export const uuid = () => crypto.randomUUID().replaceAll('-', '')

export function reject(message: string, status: StatusCode = 400): never {
  throw new HTTPException(status, { message })
}

export async function readJson<T = Record<string, unknown>>(c: Ctx): Promise<T> {
  try {
    const body = await c.req.json<T>()
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      reject('Invalid request payload.', 400)
    }
    return body
  } catch (err) {
    if (err instanceof HTTPException) throw err
    reject('Invalid JSON payload.', 400)
  }
}

export function clientIp(c: Ctx): string | null {
  const ip = c.req.header('CF-Connecting-IP')?.trim()
  return ip || null
}
