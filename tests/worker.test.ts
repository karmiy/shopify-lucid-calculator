import {expect, test} from 'vitest'
import type {Fetcher, KVNamespace} from '@cloudflare/workers-types'
import {ALLOWED_EVENTS, handleRequest, type Env} from '../worker/index'

function createMemoryKv() {
  const store = new Map<string, string>()
  const kv = {
    async get(key: string) {
      return store.get(key) ?? null
    },
    async put(key: string, value: string) {
      store.set(key, value)
    },
    async delete(key: string) {
      store.delete(key)
    },
    async list({prefix = ''}: {prefix?: string; cursor?: string} = {}) {
      const keys = [...store.keys()]
        .filter(name => name.startsWith(prefix))
        .sort()
        .map(name => ({name}))
      return {keys, list_complete: true, cacheStatus: null}
    },
  }
  return {kv: kv as unknown as KVNamespace, store}
}

function createEnv(adminToken?: string) {
  const {kv, store} = createMemoryKv()
  const assets = {
    async fetch(req: Request) {
      return new Response(`ASSET:${new URL(req.url).pathname}`, {status: 200})
    },
  } as unknown as Fetcher
  const env: Env = {ASSETS: assets, WAITLIST_KV: kv, ADMIN_TOKEN: adminToken}
  return {env, store}
}

test('POST /api/waitlist validates email, strips unexpected fields, and persists to KV', async () => {
  const {env, store} = createEnv('secret-token')

  const bad = await handleRequest(new Request('https://example.test/api/waitlist', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email: 'not-an-email'}),
  }), env)
  expect(bad.status).toBe(400)

  const ok = await handleRequest(new Request('https://example.test/api/waitlist', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      email: 'Seller@Shop.de',
      store: 'https://shop.de/admin?token=leak#hash',
      notes: 'Need 2027 XML',
      ordersBand: '100_500',
      locale: 'de',
      csv: 'SHOULD_NEVER_BE_STORED',
    }),
  }), env)
  expect(ok.status).toBe(201)
  const payload = await ok.json() as {ok: boolean; id: string}
  expect(payload.ok).toBe(true)
  expect(payload.id).toBeTruthy()

  const storedRaw = store.get(`waitlist:${payload.id}`)!
  expect(storedRaw).toBeTruthy()
  expect(storedRaw).not.toContain('SHOULD_NEVER_BE_STORED')
  expect(storedRaw).not.toContain('token=leak')
  const stored = JSON.parse(storedRaw) as Record<string, unknown>
  expect(stored.email).toBe('seller@shop.de')
  expect(stored.store).toBe('https://shop.de/admin')
  expect(stored.notes).toBe('Need 2027 XML')
  expect(stored.ordersBand).toBe('100_500')
  expect(stored.locale).toBe('de')
})

test('POST /api/event strictly enforces allowlist and rejects extra fields', async () => {
  const {env} = createEnv('secret-token')

  for (const event of ALLOWED_EVENTS) {
    const res = await handleRequest(new Request('https://example.test/api/event', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({event}),
    }), env)
    expect(res.status).toBe(200)
  }

  const unknown = await handleRequest(new Request('https://example.test/api/event', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({event: 'custom_tracking'}),
  }), env)
  expect(unknown.status).toBe(400)

  const extraField = await handleRequest(new Request('https://example.test/api/event', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({event: 'csv_uploaded', filename: 'orders.csv'}),
  }), env)
  expect(extraField.status).toBe(400)
})

test('GET /api/admin/stats requires valid token and returns aggregated funnel + waitlist', async () => {
  const unconfigured = createEnv(undefined)
  const res503 = await handleRequest(new Request('https://example.test/api/admin/stats'), unconfigured.env)
  expect(res503.status).toBe(503)

  const {env} = createEnv('top-secret-token')
  const unauth = await handleRequest(new Request('https://example.test/api/admin/stats'), env)
  expect(unauth.status).toBe(401)

  const wrong = await handleRequest(new Request('https://example.test/api/admin/stats', {
    headers: {Authorization: 'Bearer wrong-token'},
  }), env)
  expect(wrong.status).toBe(401)

  await handleRequest(new Request('https://example.test/api/event', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({event: 'page_view'}),
  }), env)
  await handleRequest(new Request('https://example.test/api/event', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({event: 'page_view'}),
  }), env)
  const created = await handleRequest(new Request('https://example.test/api/waitlist', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email: 'test@example.de', locale: 'de'}),
  }), env)
  const {id} = await created.json() as {id: string}

  const bearerRes = await handleRequest(new Request('https://example.test/api/admin/stats', {
    headers: {Authorization: 'Bearer top-secret-token'},
  }), env)
  expect(bearerRes.status).toBe(200)
  const stats = await bearerRes.json() as {
    ok: boolean
    totals: Record<string, number>
    waitlistCount: number
    waitlist: Array<{id: string; email: string}>
  }
  expect(stats.ok).toBe(true)
  expect(stats.totals.page_view).toBe(2)
  expect(stats.waitlistCount).toBe(1)
  expect(stats.waitlist[0]?.email).toBe('test@example.de')

  const headerRes = await handleRequest(new Request('https://example.test/api/admin/stats', {
    headers: {'X-Admin-Token': 'top-secret-token'},
  }), env)
  expect(headerRes.status).toBe(200)

  const delRes = await handleRequest(new Request(`https://example.test/api/admin/waitlist/${id}`, {
    method: 'DELETE',
    headers: {'X-Admin-Token': 'top-secret-token'},
  }), env)
  expect(delRes.status).toBe(200)

  const afterDel = await handleRequest(new Request('https://example.test/api/admin/stats', {
    headers: {'X-Admin-Token': 'top-secret-token'},
  }), env)
  const afterStats = await afterDel.json() as {waitlistCount: number}
  expect(afterStats.waitlistCount).toBe(0)
})

test('non-API routes delegate to ASSETS binding', async () => {
  const {env} = createEnv('token')
  const res = await handleRequest(new Request('https://example.test/'), env)
  expect(res.status).toBe(200)
  expect(await res.text()).toBe('ASSET:/')
})
