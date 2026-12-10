import {expect, test} from 'vitest'
import {defaultFilters, filterOrders, fulfillmentCoverage} from '../src/lib/filterOrders'
import {groupShopifyOrders} from '../src/lib/orderGrouper'
import {parseShopifyCsv} from '../src/lib/csvParser'
import {sampleCsv} from '../src/lib/sampleData'

const orders = groupShopifyOrders(parseShopifyCsv(sampleCsv))
const order = orders[0]!
test('includes only German ship-to and counts missing separately', () => {
  const scoped = [{...order, country: 'FR', billing: 'DE'}, {...order, country: ''}, {...order, country: ' de '}]
  expect(filterOrders(scoped, defaultFilters)).toMatchObject({counts: {foreign: 1, missingDestination: 1}, included: [scoped[2]]})
})
test('all filters apply and buckets count each order once', () => {
  const combined = {...order, financial: ' Refunded ', canceled: '2026-02-01'}
  expect(filterOrders([combined], defaultFilters).counts).toMatchObject({cancelled: 1, refunded: 0})
  expect(filterOrders([combined], {...defaultFilters, cancelled: true}).counts.refunded).toBe(1)
  expect(filterOrders([combined], {...defaultFilters, cancelled: true, refunded: true}).included).toHaveLength(1)
  expect(filterOrders(orders, defaultFilters).counts).toMatchObject({foreign: 1, cancelled: 1, refunded: 1, unfulfilled: 1})
})
test('flags partial refund and checks the timestamp calendar date', () => {
  const partial = {...order, financial: 'Partially-refunded', fulfilledAt: '2026-02-01T00:30:00+13:00'}
  expect(filterOrders([partial], defaultFilters).partialRefunds).toEqual([partial])
  expect(fulfillmentCoverage([partial, {...order, fulfilledAt: '2026-02-30'}, {...order, fulfilledAt: '2026-01-31'}],
    {year: 2026, start: 2, end: 2})).toEqual({missing: 1, outside: 1})
})
