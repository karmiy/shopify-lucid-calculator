export const maxBytes = 25 * 1024 * 1024
export const required = ['Name', 'Shipping Country', 'Financial Status', 'Fulfillment Status', 'Canceled at',
  'Lineitem quantity', 'Lineitem SKU', 'Lineitem name'] as const
export const optional = ['Id', 'Lineitem requires shipping', 'Lineitem fulfillment status', 'Fulfilled at', 'Created at'] as const
export type Column = typeof required[number] | typeof optional[number]
export type ProjectedRow = {record: number; cells: Partial<Record<Column, string>>}
export type CsvIssue = 'size' | 'empty' | 'quote' | 'width' | 'missing' | 'duplicateHeader' | 'orphan' | 'read'
export class CsvError extends Error {
  constructor(public issue: CsvIssue, public record = 0, public field = '') {
    super([issue, record || '', field].filter(Boolean).join(' · '))
  }
}
const aliases = new Map([['Cancelled at', 'Canceled at'], ['Lineitem sku', 'Lineitem SKU']])
const columns = new Set<string>([...required, ...optional])

export function parseShopifyCsv(text: string, progress?: (percent: number) => void): ProjectedRow[] {
  if (new TextEncoder().encode(text).length > maxBytes) throw new CsvError('size')
  const rows: ProjectedRow[] = []
  let header: (Column | undefined)[] | undefined
  let record = 1
  let values: string[] = []
  let field = ''
  let state: 'plain' | 'quoted' | 'closed' = 'plain'

  function finishRecord() {
    if (!values.every(value => !value.trim())) {
      if (!header) {
        const seen = new Set<Column>()
        header = values.map(value => {
          const canonical = aliases.get(value.trim()) ?? value.trim()
          if (!columns.has(canonical)) return undefined
          const column = canonical as Column
          if (seen.has(column)) throw new CsvError('duplicateHeader', record, column)
          seen.add(column)
          return column
        })
        for (const column of required) if (!seen.has(column)) throw new CsvError('missing', record, column)
      } else {
        if (values.length !== header.length) throw new CsvError('width', record)
        const cells: ProjectedRow['cells'] = {}
        header.forEach((column, index) => {
          if (column) cells[column] = values[index]?.trim() ?? ''
        })
        rows.push({record, cells})
      }
    }
    record++
    values = []
  }

  for (let index = text.startsWith('\uFEFF') ? 1 : 0; index < text.length; index++) {
    if (index % 262144 === 0) progress?.(Math.floor(index * 95 / text.length))
    const char = text.charAt(index)
    if (state === 'quoted') {
      if (char !== '"') field += char
      else if (text.charAt(index + 1) === '"') { field += '"'; index++ }
      else state = 'closed'
      continue
    }
    if (char === ',' || char === '\n' || char === '\r') {
      values.push(field)
      field = ''
      state = 'plain'
      if (char !== ',') {
        if (char === '\r' && text.charAt(index + 1) === '\n') index++
        finishRecord()
      }
    } else if (char === '"' && state === 'plain' && field === '') state = 'quoted'
    else if (char === '"' || state === 'closed') throw new CsvError('quote', record)
    else field += char
  }
  if (state === 'quoted') throw new CsvError('quote', record)
  values.push(field)
  finishRecord()
  if (!rows.length) throw new CsvError('empty')
  return rows
}
