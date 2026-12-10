import {CsvError, type Column, type ProjectedRow} from './csvParser'
import type {Order} from './types'

const metadata = ['Shipping Country', 'Financial Status', 'Fulfillment Status', 'Canceled at', 'Id', 'Fulfilled at', 'Created at'] as const
export const normalizeStatus = (value: string) => value.trim().toLowerCase().replace(/[\s-]+/g, '_')
const normalize = (column: Column, value: string) => {
  if (column === 'Shipping Country') return value.toUpperCase()
  if (column === 'Financial Status' || column === 'Fulfillment Status') return normalizeStatus(value)
  return value
}

export function groupShopifyOrders(rows: ProjectedRow[]): Order[] {
  const groups = new Map<string, {order: Order; first: ProjectedRow['cells']; seen: Set<string>}>()
  const ids = new Map<string, Order>()
  let previous = ''
  for (const {record, cells} of rows) {
    const get = (field: Column) => cells[field]?.trim() ?? ''
    const sku = get('Lineitem SKU')
    const name = get('Lineitem name')
    const quantityText = get('Lineitem quantity')
    const explicit = get('Name')
    if (!explicit && (!previous || !(sku || name) || !quantityText || metadata.some(get))) {
      throw new CsvError('orphan', record, 'Name')
    }
    const key = explicit || previous
    previous = key
    let group = groups.get(key)
    if (!group) {
      group = {first: cells, seen: new Set(), order: {
        name: key, record, country: get('Shipping Country').toUpperCase(),
        financial: normalizeStatus(get('Financial Status')), fulfillment: normalizeStatus(get('Fulfillment Status')),
        canceled: get('Canceled at'), fulfilledAt: get('Fulfilled at'), lines: [], issues: [], duplicate: false,
      }}
      groups.set(key, group)
    }
    const {order, first, seen} = group
    const issue = (field: Column) => order.issues.push({record, field})
    for (const field of metadata) {
      const value = get(field)
      if (value && normalize(field, value) !== normalize(field, first[field] ?? '')) issue(field)
    }
    const id = get('Id')
    if (id) {
      const prior = ids.get(id)
      if (prior && prior !== order) {
        issue('Id')
        if (!prior.issues.some(problem => problem.field === 'Id')) prior.issues.push({record: prior.record, field: 'Id'})
      } else ids.set(id, order)
    }
    const quantity = Number(quantityText)
    const shipping = get('Lineitem requires shipping').toLowerCase()
    if (!/^\d+$/.test(quantityText) || !Number.isSafeInteger(quantity) || quantity < 1) issue('Lineitem quantity')
    if (!sku && !name) issue('Lineitem name')
    if (shipping && shipping !== 'true' && shipping !== 'false') issue('Lineitem requires shipping')
    const signature = JSON.stringify([explicit, ...metadata.map(get), sku, name, quantityText, shipping, get('Lineitem fulfillment status')])
    if (seen.has(signature)) order.duplicate = true
    seen.add(signature)
    if (shipping !== 'false') order.lines.push({
      key: sku ? 'sku:' + sku : 'name:' + name, name, quantity,
      assumedPhysical: !shipping, fulfillment: normalizeStatus(get('Lineitem fulfillment status')),
    })
  }
  return [...groups.values()].map(({order}) => order)
}
