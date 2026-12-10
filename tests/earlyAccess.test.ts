import {afterEach, expect, test, vi} from 'vitest'
import {
  DEFAULT_WAITLIST_ENDPOINT,
  deleteLead,
  mailDraft,
  readLead,
  saveLead,
  submitLead,
  validateLead,
  waitlistEndpoint,
  type LeadInput,
} from '../src/lib/earlyAccess'

const input: LeadInput = {
  email: 'owner@example.com',
  store: 'https://shop.example.com/?a=secret#tab',
  ordersBand: '100_500',
  pain: 'Time & effort',
  interest: true,
}
const lead = validateLead(input, 'en').lead!

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('accepts email-only submission and validates optional HTTPS store URL', () => {
  const minimal = validateLead({email: 'seller@shop.de', store: '', ordersBand: '', pain: '', interest: false}, 'de')
  expect(minimal.errors).toEqual({})
  expect(minimal.lead?.email).toBe('seller@shop.de')
  expect(minimal.lead?.store).toBe('')

  expect(lead.store).toBe('https://shop.example.com/')
  for (const store of ['http://shop.example.com', 'https://user:pass@shop.example.com', 'not a url']) {
    expect(validateLead({...input, store}, 'en').errors.store).toBe('invalidStore')
  }
})

test('validates email format and max notes length', () => {
  expect(validateLead({...input, email: 'invalid', pain: 'a'.repeat(501)}, 'en').errors)
    .toEqual({email: 'invalidEmail', pain: 'invalidPain'})
  expect(validateLead({...input, pain: 'a'.repeat(500)}, 'de').lead).toBeTruthy()
  expect(validateLead({...input, pain: 'a'.repeat(501)}, 'en').lead).toBeNull()
})

test('persists and deletes only the lead and reports session fallback honestly', () => {
  expect(saveLead(lead)).toBe('saved')
  expect(readLead()).toEqual(lead)
  expect(deleteLead()).toBe(true)
  expect(readLead()).toBeNull()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error() })
  expect(saveLead(lead)).toBe('session')
})

test('encodes only the lead summary in the mailto handoff and supports fallback without draft', () => {
  const link = mailDraft('founder@example.com', lead, 'en')!
  expect(link).toMatch(/^mailto:founder@example.com\?subject=/)
  expect(link).toContain('Time%20%26%20effort')
  expect(new URL(link).searchParams.get('body')).toContain('Interest at $149/year: Yes')
  expect(link).not.toContain('secret')

  const emptyDraftLink = mailDraft('founder@example.com', null, 'de')!
  expect(emptyDraftLink).toMatch(/^mailto:founder@example.com\?subject=/)
  expect(mailDraft(undefined, lead, 'en')).toBeNull()
})

test('defaults waitlist endpoint to same-origin /api/waitlist', () => {
  expect(waitlistEndpoint(undefined)).toBe(DEFAULT_WAITLIST_ENDPOINT)
  expect(waitlistEndpoint('')).toBe(DEFAULT_WAITLIST_ENDPOINT)
  expect(waitlistEndpoint('/api/waitlist')).toBe('/api/waitlist')
  expect(waitlistEndpoint('https://example.com/lead')).toBe('https://example.com/lead')
  expect(waitlistEndpoint('http://insecure.example.com/lead')).toBeNull()
})

test('sends only validated lead fields to /api/waitlist and handles failure', async () => {
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<{ok: boolean}>>()
    .mockResolvedValueOnce({ok: true})
    .mockRejectedValueOnce(Error())
  vi.stubGlobal('fetch', fetcher)

  const value = {...lead, csv: 'private-order-data'}
  expect(await submitLead(value)).toBe('sent')
  expect(fetcher.mock.calls[0]?.[0]).toBe('/api/waitlist')
  const options = fetcher.mock.calls[0]?.[1]
  expect(options?.method).toBe('POST')
  expect(JSON.parse(String(options?.body))).toEqual({
    email: 'owner@example.com',
    store: 'https://shop.example.com/',
    notes: 'Time & effort',
    ordersBand: '100_500',
    locale: 'en',
    priceAccepted: true,
  })
  expect(String(options?.body)).not.toContain('private-order-data')
  expect(await submitLead(value)).toBe('sendFailed')
})
