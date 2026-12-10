import {expect, test} from 'vitest'
import {parseShopifyCsv, required} from '../src/lib/csvParser'
import {groupShopifyOrders} from '../src/lib/orderGrouper'

function orders(lines: string) {
  return groupShopifyOrders(parseShopifyCsv(required.join(',') + ',Id,Lineitem requires shipping\n' + lines))
}
test('groups repeated and unnamed lines using first-row order fields', () => {
  const result = orders('#1,de,paid,fulfilled,,1,A,Item,1,true\n#1,,,,,2,B,Item,,true\n,,,,,1,C,Item,,true')
  expect(result).toHaveLength(1)
  expect(result[0]).toMatchObject({country: 'DE', financial: 'paid', issues: []})
  expect(result[0]?.lines.map(line => line.quantity)).toEqual([1, 2, 1])
})
test('rejects unnamed orphan and unnamed metadata', () => {
  expect(() => orders(',,,,,1,A,Item,,true')).toThrow('orphan')
  expect(() => orders('#1,DE,paid,fulfilled,,1,A,Item,,true\n,DE,,,,1,A,Item,,true')).toThrow('orphan')
})
test('quarantines both conflicting metadata and shared IDs', () => {
  const result = orders('#1,DE,paid,fulfilled,,1,A,Item,1,true\n#1,FR,,,,1,A,Item,,true\n#2,DE,paid,fulfilled,,1,A,Item,1,true')
  expect(result.map(order => order.issues.map(issue => issue.field))).toEqual([['Shipping Country', 'Id'], ['Id']])
})
test('keeps fallback names separate and drops explicitly digital lines', () => {
  const result = orders('#1,DE,paid,fulfilled,,1,A,Item,,true\n#1,,,,,1,,A,,\n#2,DE,paid,fulfilled,,1,D,Digital,,false')
  expect(result[0]?.lines.map(line => [line.key, line.assumedPhysical])).toEqual([['sku:A', false], ['name:A', true]])
  expect(result[1]?.lines).toEqual([])
})
test('quarantines invalid quantities and flags duplicate projections', () => {
  const result = orders('#1,DE,paid,fulfilled,,1.2,A,Item,,true\n#1,DE,paid,fulfilled,,1.2,A,Item,,true')
  expect(result[0]?.duplicate).toBe(true)
  expect(result[0]?.issues[0]?.field).toBe('Lineitem quantity')
})
