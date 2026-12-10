import {CsvError, maxBytes, parseShopifyCsv, type CsvIssue} from './csvParser'
import {groupShopifyOrders} from './orderGrouper'
import type {Order} from './types'

export type ImportRequest = {requestId: number; file?: File; text?: string}
export type ImportResponse =
  | {requestId: number; progress: number}
  | {requestId: number; orders: Order[]}
  | {requestId: number; issue: CsvIssue; record: number; field: string}

self.onmessage = async (event: MessageEvent<ImportRequest>) => {
  const {requestId, file, text} = event.data
  const send = (message: ImportResponse) => self.postMessage(message)
  try {
    send({requestId, progress: 0})
    if (file && file.size > maxBytes) throw new CsvError('size')
    const input = file ? new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer()) : text ?? ''
    const rows = parseShopifyCsv(input, progress => send({requestId, progress}))
    send({requestId, progress: 95})
    send({requestId, orders: groupShopifyOrders(rows)})
  } catch (error) {
    const problem = error instanceof CsvError ? error : new CsvError('read')
    send({requestId, issue: problem.issue, record: problem.record, field: problem.field})
  }
}
