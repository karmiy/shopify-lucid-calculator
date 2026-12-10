import {expect, test} from 'vitest'
import {makeCsv, makeSummary, makeXml} from '../src/lib/exporters'
import {periodDates} from '../src/lib/filterOrders'
import {calculateWeights} from '../src/lib/weightCalculator'

const dates = periodDates({year: 2024, start: 2, end: 2})!
const rows = calculateWeights([], new Map(), [], [2, 5], new Map(), 2024).rows
test('exports eight sorted CSV rows with a leap-year period and exact source', () => {
  const lines = makeCsv(rows, dates, 'sample').trim().split('\r\n')
  expect(lines[0]).toBe('reporting_period_from,reporting_period_to,material_code,material_en,material_de,total_kg,source')
  expect(lines.slice(1).map(line => line.split(',')[2])).toEqual(['10000','20000','30000','40000','50000','60000','70000','80000'])
  expect(lines[1]).toBe('2024-02-01,2024-02-29,10000,Glass,Glas,0.000,sample')
  expect(makeCsv(rows, dates, 'shopify_orders')).toContain(',shopify_orders')
})
test('localizes summaries and writes the XML mass with a decimal comma', () => {
  expect(makeSummary(rows, dates, 'sample', 'de')).toContain('Glas: 0,000 kg')
  expect(makeSummary(rows, dates, 'sample', 'en')).toContain('Glass: 0.000 kg')
  expect(makeXml(rows, dates, 'DE1234567890123', 'HJM1')).toContain('<Mass>0,000</Mass>')
  expect(makeXml(rows, dates, 'DE1234567890123', 'HJM1')?.charCodeAt(0)).toBe(0xFEFF)
  expect(makeXml(rows, dates, '<invalid>', 'HJM1')).toBeNull()
})
