import type {Fetcher, KVNamespace} from '@cloudflare/workers-types'

export const ALLOWED_EVENTS = [
  'page_view',
  'sample_loaded',
  'csv_uploaded',
  'export_clicked',
  'early_access_opened',
  'waitlist_submitted',
] as const

export type AnalyticsEvent = (typeof ALLOWED_EVENTS)[number]

export interface Env {
  ASSETS: Fetcher
  WAITLIST_KV: KVNamespace
  ADMIN_TOKEN?: string
}

export interface WaitlistRecord {
  id: string
  email: string
  store?: string
  notes?: string
  ordersBand?: string
  locale: 'en' | 'de'
  priceAccepted?: boolean
  createdAt: string
}

const ALLOWED_EVENT_SET = new Set<string>(ALLOWED_EVENTS)
const EMAIL_PATTERN = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
const MAX_WAITLIST_BYTES = 4096
const MAX_EVENT_BYTES = 256

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  })
}

function normalizeHttpsUrl(value: unknown): string | undefined | null {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (trimmed.length > 300 || !/^https:\/\/[^/]/i.test(trimmed)) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    url.search = ''
    url.hash = ''
    return url.href
  } catch {
    return null
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a)
  const bBytes = new TextEncoder().encode(b)
  if (aBytes.length !== bBytes.length) return false
  let diff = 0
  for (let i = 0; i < aBytes.length; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0)
  }
  return diff === 0
}

function extractAdminToken(request: Request): string | null {
  const auth = request.headers.get('Authorization')
  if (auth) {
    const match = /^Bearer\s+(.+)$/i.exec(auth.trim())
    if (match?.[1]) return match[1].trim()
  }
  const headerToken = request.headers.get('X-Admin-Token')
  if (headerToken?.trim()) return headerToken.trim()
  return null
}

async function readJsonBody(request: Request, maxBytes: number): Promise<{ok: true; value: Record<string, unknown>} | {ok: false; status: number; error: string}> {
  const contentLength = request.headers.get('Content-Length')
  if (contentLength && Number(contentLength) > maxBytes) {
    return {ok: false, status: 413, error: 'payload_too_large'}
  }
  let text: string
  try {
    text = await request.text()
  } catch {
    return {ok: false, status: 400, error: 'invalid_body'}
  }
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return {ok: false, status: 413, error: 'payload_too_large'}
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return {ok: false, status: 400, error: 'invalid_json'}
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {ok: false, status: 400, error: 'invalid_json'}
  }
  return {ok: true, value: parsed as Record<string, unknown>}
}

async function handleWaitlist(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ok: false, error: 'method_not_allowed'}, 405, {Allow: 'POST'})
  }
  const body = await readJsonBody(request, MAX_WAITLIST_BYTES)
  if (!body.ok) return json({ok: false, error: body.error}, body.status)

  const raw = body.value
  const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : ''
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return json({ok: false, error: 'invalid_email'}, 400)
  }

  const store = normalizeHttpsUrl(raw.store)
  if (store === null) {
    return json({ok: false, error: 'invalid_store'}, 400)
  }

  const rawNotes = raw.notes ?? raw.pain
  let notes: string | undefined
  if (rawNotes !== undefined && rawNotes !== null && rawNotes !== '') {
    if (typeof rawNotes !== 'string') return json({ok: false, error: 'invalid_notes'}, 400)
    const trimmed = rawNotes.trim()
    if (trimmed.length > 500) return json({ok: false, error: 'invalid_notes'}, 400)
    if (trimmed) notes = trimmed
  }

  let ordersBand: string | undefined
  if (raw.ordersBand !== undefined && raw.ordersBand !== null && raw.ordersBand !== '') {
    if (typeof raw.ordersBand !== 'string') return json({ok: false, error: 'invalid_orders_band'}, 400)
    const trimmed = raw.ordersBand.trim()
    if (trimmed.length > 64) return json({ok: false, error: 'invalid_orders_band'}, 400)
    if (trimmed) ordersBand = trimmed
  }

  const rawLocale = raw.locale ?? raw.language
  const locale: 'en' | 'de' = rawLocale === 'de' ? 'de' : 'en'
  const priceAccepted = typeof raw.priceAccepted === 'boolean' ? raw.priceAccepted : undefined

  const createdAt = new Date().toISOString()
  const rand = crypto.randomUUID().slice(0, 8)
  const id = `${createdAt.replace(/[:.]/g, '-')}_${rand}`

  const record: WaitlistRecord = {
    id,
    email,
    ...(store ? {store} : {}),
    ...(notes ? {notes} : {}),
    ...(ordersBand ? {ordersBand} : {}),
    locale,
    ...(priceAccepted !== undefined ? {priceAccepted} : {}),
    createdAt,
  }

  await env.WAITLIST_KV.put(`waitlist:${id}`, JSON.stringify(record))
  return json({ok: true, id, createdAt}, 201)
}

async function incrementCounter(kv: KVNamespace, key: string): Promise<number> {
  const current = await kv.get(key)
  const next = (current ? Number.parseInt(current, 10) || 0 : 0) + 1
  await kv.put(key, String(next))
  return next
}

async function handleEvent(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ok: false, error: 'method_not_allowed'}, 405, {Allow: 'POST'})
  }
  const body = await readJsonBody(request, MAX_EVENT_BYTES)
  if (!body.ok) return json({ok: false, error: body.error}, body.status)

  const keys = Object.keys(body.value)
  const event = body.value.event
  if (keys.length !== 1 || keys[0] !== 'event' || typeof event !== 'string' || !ALLOWED_EVENT_SET.has(event)) {
    return json({ok: false, error: 'invalid_event'}, 400)
  }

  const date = new Date().toISOString().slice(0, 10)
  await Promise.all([
    incrementCounter(env.WAITLIST_KV, `metric:total:${event}`),
    incrementCounter(env.WAITLIST_KV, `metric:day:${date}:${event}`),
  ])

  return json({ok: true, event, date}, 200)
}

async function listAllKeys(kv: KVNamespace, prefix: string): Promise<string[]> {
  const names: string[] = []
  let cursor: string | undefined
  for (;;) {
    const page = await kv.list({prefix, cursor})
    for (const key of page.keys) names.push(key.name)
    if (page.list_complete) break
    cursor = page.cursor
  }
  return names
}

function authorizeAdmin(request: Request, env: Env): Response | null {
  const expected = env.ADMIN_TOKEN?.trim()
  if (!expected) {
    return json({ok: false, error: 'admin_not_configured'}, 503)
  }
  const provided = extractAdminToken(request)
  if (!provided || !constantTimeEqual(provided, expected)) {
    return json({ok: false, error: 'unauthorized'}, 401)
  }
  return null
}

async function handleAdminStats(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return json({ok: false, error: 'method_not_allowed'}, 405, {Allow: 'GET'})
  }
  const denied = authorizeAdmin(request, env)
  if (denied) return denied

  const [totalValues, dayKeys, waitlistKeys] = await Promise.all([
    Promise.all(ALLOWED_EVENTS.map(async event => [event, Number.parseInt((await env.WAITLIST_KV.get(`metric:total:${event}`)) ?? '0', 10) || 0] as const)),
    listAllKeys(env.WAITLIST_KV, 'metric:day:'),
    listAllKeys(env.WAITLIST_KV, 'waitlist:'),
  ])

  const totals = Object.fromEntries(totalValues) as Record<AnalyticsEvent, number>

  const daily: Record<string, Partial<Record<AnalyticsEvent, number>>> = {}
  await Promise.all(dayKeys.map(async key => {
    const match = /^metric:day:(\d{4}-\d{2}-\d{2}):([a-z_]+)$/.exec(key)
    if (!match?.[1] || !match[2] || !ALLOWED_EVENT_SET.has(match[2])) return
    const date = match[1]
    const event = match[2] as AnalyticsEvent
    const count = Number.parseInt((await env.WAITLIST_KV.get(key)) ?? '0', 10) || 0
    daily[date] ??= {}
    daily[date][event] = count
  }))

  const sortedDaily = Object.fromEntries(Object.entries(daily).sort(([a], [b]) => b.localeCompare(a)))

  const waitlistRaw = await Promise.all(waitlistKeys.map(async key => {
    const raw = await env.WAITLIST_KV.get(key)
    if (!raw) return null
    try {
      return JSON.parse(raw) as WaitlistRecord
    } catch {
      return null
    }
  }))

  const waitlist = waitlistRaw
    .filter((item): item is WaitlistRecord => item !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return json({
    ok: true,
    generatedAt: new Date().toISOString(),
    totals,
    daily: sortedDaily,
    waitlistCount: waitlist.length,
    waitlist,
  })
}

async function handleAdminDeleteWaitlist(request: Request, env: Env, id: string): Promise<Response> {
  if (request.method !== 'DELETE') {
    return json({ok: false, error: 'method_not_allowed'}, 405, {Allow: 'DELETE'})
  }
  const denied = authorizeAdmin(request, env)
  if (denied) return denied

  if (!id || id.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return json({ok: false, error: 'invalid_id'}, 400)
  }
  await env.WAITLIST_KV.delete(`waitlist:${id}`)
  return json({ok: true, deleted: id}, 200)
}

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const {pathname} = url

  if (pathname === '/api/waitlist') {
    return handleWaitlist(request, env)
  }
  if (pathname === '/api/event') {
    return handleEvent(request, env)
  }
  if (pathname === '/api/admin/stats') {
    return handleAdminStats(request, env)
  }
  if (pathname.startsWith('/api/admin/waitlist/')) {
    const id = decodeURIComponent(pathname.slice('/api/admin/waitlist/'.length))
    return handleAdminDeleteWaitlist(request, env, id)
  }
  if (pathname.startsWith('/api/')) {
    return json({ok: false, error: 'not_found'}, 404)
  }

  // Serve public files and prebuilt routes through the static asset binding.
  return env.ASSETS.fetch(request as never) as unknown as Promise<Response>
}

export default {
  fetch: handleRequest,
}
