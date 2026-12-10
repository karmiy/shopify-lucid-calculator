import {expect, test} from 'vitest'
import {bandFor, calculateWeights, exportBlockers, parseMilligrams} from '../src/lib/weightCalculator'
import {defaultFilters, filterOrders} from '../src/lib/filterOrders'
import {groupShopifyOrders} from '../src/lib/orderGrouper'
import {parseShopifyCsv} from '../src/lib/csvParser'
import {sampleBands, sampleCsv, samplePrimary} from '../src/lib/sampleData'

const {included} = filterOrders(groupShopifyOrders(parseShopifyCsv(sampleCsv)), defaultFilters)
const mappings = new Map(Object.entries(samplePrimary))
const mass = (result: ReturnType<typeof calculateWeights>, code: string) => result.rows.find(row => row.code === code)
test('calculates sample mass with one tare per German order', () => {
  const result = calculateWeights(included, mappings, sampleBands, [2, 5], new Map(), 2026)
  expect(result.units).toBe(4n)
  expect(mass(result, '20000')?.total_kg).toBe('0.120')
  expect(mass(result, '50000')?.total_kg).toBe('0.010')
})
test('rounds once, flags tiny mass and rejects extra input precision', () => {
  const zero = [{confirmed: true, grams: {}}]
  const scoped = [included[0]!]
  const weights = (paper: string) => new Map([
    ['sku:SLEEVE', {confirmed: true, grams: {paper}}],
    ['sku:BAG', {confirmed: true, grams: {}}],
  ])
  expect(mass(calculateWeights(scoped, weights('0,250'), [...zero, ...zero], [2, 5], new Map(), 2026), '20000')?.total_kg).toBe('0.001')
  expect(mass(calculateWeights(scoped, weights('0.001'), [...zero, ...zero], [2, 5], new Map(), 2026), '20000')?.roundsToZero).toBe(true)
  for (const invalid of ['0.0001', '-1', '1e3', '1,000.7', '1 000']) expect(parseMilligrams(invalid)).toBeNull()
})
test('selects parcel boundaries and replaces all tare once', () => {
  expect([2n, 3n, 5n, 6n].map(units => bandFor(units, 2, 5))).toEqual([0, 1, 1, 2])
  const result = calculateWeights(included, mappings, sampleBands, [2, 5],
    new Map([['#1001', {confirmed: true, grams: {glass: '2'}}]]), 2027)
  expect(mass(result, '20000')?.total_kg).toBe('0.045')
  expect(mass(result, '10000')?.total_kg).toBe('0.002')
  expect(mass(result, '68000')).toBeDefined()
  expect(mass(result, '60000')).toBeUndefined()
})
test('gates unresolved reports', () => {
  expect(exportBlockers({units: 0n, complete: false, validBounds: true, quarantine: false, period: false, coverage: false, carton: false}))
    .toEqual(['noUnits', 'weightGate', 'quarantineGate', 'periodGate', 'coverageGate', 'cartonGate'])
})
