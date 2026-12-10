import {normalizeStatus} from './orderGrouper'
import type {Order, Period} from './types'

export type Filters = {cancelled: boolean; refunded: boolean; unfulfilled: boolean}
export const defaultFilters: Filters = {cancelled: false, refunded: false, unfulfilled: false}
export const buckets = ['quarantine', 'missingDestination', 'foreign', 'unknownStatus', 'cancelled',
  'refunded', 'unfulfilled', 'digital', 'excluded'] as const
const pending = new Set(['unfulfilled', 'partial', 'partially_fulfilled', 'pending', 'restocked'])

export function filterOrders(orders: Order[], filters: Filters, excluded: ReadonlySet<string> = new Set()) {
  const counts = {quarantine: 0, missingDestination: 0, foreign: 0, unknownStatus: 0,
    cancelled: 0, refunded: 0, unfulfilled: 0, digital: 0, excluded: 0}
  const included = orders.filter(order => {
    const country = order.country.trim().toUpperCase()
    const financial = normalizeStatus(order.financial)
    const fulfillment = normalizeStatus(order.fulfillment)
    if (order.issues.length) counts.quarantine++
    else if (!country) counts.missingDestination++
    else if (country !== 'DE') counts.foreign++
    else if (!financial || (fulfillment !== 'fulfilled' && !pending.has(fulfillment))) counts.unknownStatus++
    else if (order.canceled && !filters.cancelled) counts.cancelled++
    else if (financial === 'refunded' && !filters.refunded) counts.refunded++
    else if (fulfillment !== 'fulfilled' && !filters.unfulfilled) counts.unfulfilled++
    else if (!order.lines.length) counts.digital++
    else if (excluded.has(order.name)) counts.excluded++
    else return true
    return false
  })
  return {counts, included, partialRefunds: included.filter(order => normalizeStatus(order.financial) === 'partially_refunded'),
    assumedPhysical: included.reduce((count, order) => count + order.lines.filter(line => line.assumedPhysical).length, 0)}
}

export function periodDates({year, start, end}: Period) {
  if (!Number.isInteger(year) || year < 2019 || year > 9999 || !Number.isInteger(start) ||
      !Number.isInteger(end) || start < 1 || end > 12 || start > end) return null
  const part = (month: number) => String(month).padStart(2, '0')
  return {from: year + '-' + part(start) + '-01',
    to: year + '-' + part(end) + '-' + new Date(Date.UTC(year, end, 0)).getUTCDate()}
}

export function fulfillmentCoverage(orders: Order[], period: Period) {
  const dates = periodDates(period)
  let missing = 0
  let outside = 0
  for (const order of orders) {
    const date = order.fulfilledAt.match(/^\d{4}-\d{2}-\d{2}(?=$|[ T])/)?.[0]
    const parsed = date ? new Date(date + 'T00:00:00Z') : null
    if (!date || !parsed || !Number.isFinite(parsed.getTime()) || !parsed.toISOString().startsWith(date)) missing++
    else if (dates && (date < dates.from || date > dates.to)) outside++
  }
  return {missing, outside}
}
