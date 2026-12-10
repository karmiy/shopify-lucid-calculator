import {afterEach, expect, test, vi} from 'vitest'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {App} from '../src/App'
import {parseShopifyCsv} from '../src/lib/csvParser'
import {groupShopifyOrders} from '../src/lib/orderGrouper'
import type {ImportRequest, ImportResponse} from '../src/lib/csvWorker'

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals() })

class MockWorker {
  onmessage?: (event: {data: ImportResponse}) => void
  terminate() {}
  postMessage({requestId, text}: ImportRequest) {
    this.onmessage?.({data: {requestId, orders: groupShopifyOrders(parseShopifyCsv(text ?? ''))}})
  }
}

test('sample loads exact totals, locale preserves state, confirmed export works, and only allowlisted same-origin events are sent', async () => {
  const fetcher = vi.fn<(url: string, options?: RequestInit) => Promise<{ok: boolean}>>().mockResolvedValue({ok: true})
  vi.stubGlobal('fetch', fetcher)
  vi.stubGlobal('Worker', MockWorker)

  render(<App/>)
  fireEvent.click(screen.getByRole('button', {name: 'Load Sample German Shopify Orders CSV'}))
  expect(screen.getByText('0.120 kg')).toBeTruthy()
  expect(screen.getByText('0.010 kg')).toBeTruthy()
  expect(screen.getByText('Eligible orders').previousElementSibling?.textContent).toBe('2')
  expect(screen.getByText('Physical units').previousElementSibling?.textContent).toBe('4')
  expect((screen.getByRole('button', {name: 'Download CSV'}) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', {name: 'DE'}))
  expect(screen.getByText('0,120 kg')).toBeTruthy()
  expect(screen.getByText('Berücksichtigte Bestellungen').previousElementSibling?.textContent).toBe('2')
  fireEvent.click(screen.getByRole('button', {name: 'EN'}))
  fireEvent.click(screen.getByLabelText('I confirm these are the shipments and period I intend to count.'))
  expect((screen.getByRole('button', {name: 'Download CSV'}) as HTMLButtonElement).disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', {name: 'Copy Summary'}))
  const area = await screen.findByRole('textbox', {name: 'Select and copy this text manually.'})
  expect((area as HTMLTextAreaElement).value).toContain('0.120 kg')

  // Verify privacy: only same-origin /api/event calls with allowlisted event names, never CSV content
  const calls = fetcher.mock.calls
  expect(calls.length).toBeGreaterThanOrEqual(3)
  for (const [url, options] of calls) {
    expect(url).toBe('/api/event')
    const body = JSON.parse(String(options?.body)) as Record<string, unknown>
    expect(Object.keys(body)).toEqual(['event'])
    expect(['page_view', 'sample_loaded', 'export_clicked']).toContain(body.event)
  }

  // Open early-access modal and submit directly to POST /api/waitlist
  fireEvent.click(screen.getByRole('button', {name: /Export LUCID XML/i}))
  fireEvent.change(screen.getByLabelText('Email'), {target: {value: 'merchant@shop.de'}})
  fireEvent.click(screen.getByRole('button', {name: 'Join early access'}))

  await waitFor(() => {
    expect(screen.getByText("You're on the early-access list! We'll email you before launch.")).toBeTruthy()
  })

  const waitlistCall = fetcher.mock.calls.find(([url]) => url === '/api/waitlist')
  expect(waitlistCall).toBeTruthy()
  expect(JSON.parse(String(waitlistCall?.[1]?.body))).toMatchObject({
    email: 'merchant@shop.de',
    locale: 'en',
  })

  const mailLink = screen.getByRole('link', {name: 'Email founder directly'}) as HTMLAnchorElement
  expect(mailLink.href).toMatch(/^mailto:karmiy\.hong@gmail\.com\?subject=/)
})
