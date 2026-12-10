import {expect, test} from 'vitest'
import {maxBytes, parseShopifyCsv, required} from '../src/lib/csvParser'

const header = required.join(',')
const row = '#1,DE,paid,fulfilled,,1,SKU,Item'
test('projects only documented columns across aliases, BOM, CRLF and quoted multiline values', () => {
  const source = '\uFEFF' + header.replace('Canceled at', 'Cancelled at').replace('Lineitem SKU', 'Lineitem sku')
    + ',Phone,Phone\r\n' + row.replace('Item', '"Item, ""Blue""\nBox"') + ',private,private\r\n'
  const result = parseShopifyCsv(source)
  expect(result[0]?.cells['Lineitem name']).toBe('Item, "Blue"\nBox')
  expect(JSON.stringify(result)).not.toContain('private')
})
test.each([
  [header + ',Cancelled at\n' + row, 'duplicateHeader'],
  [header + '\n' + row + ',"private', 'quote'],
  [header + '\n' + row + ',private', 'width'],
  [header.replace('Name,', 'Unknown,') + '\n' + row, 'missing'],
  [header, 'empty'],
])('reports structural failures without raw values (%#)', (input, issue) => {
  try { parseShopifyCsv(input); throw Error('expected failure') }
  catch (error) {
    expect(String(error)).toContain(issue)
    expect(String(error)).not.toContain('private')
  }
})
test('rejects files over the byte limit', () => {
  expect(() => parseShopifyCsv('ä'.repeat(maxBytes / 2 + 1))).toThrow('size')
})
