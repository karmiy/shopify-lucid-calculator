export type Material = 'glass' | 'paper' | 'ferrous' | 'aluminium' | 'plastic' | 'carton' | 'composite' | 'other'
export type Weights = {confirmed: boolean; grams: Partial<Record<Material, string>>}
export type OrderLine = {key: string; name: string; quantity: number; assumedPhysical: boolean; fulfillment: string}
export type Order = {
  name: string; record: number; country: string; financial: string; fulfillment: string
  canceled: string; fulfilledAt: string; lines: OrderLine[]
  issues: {record: number; field: string}[]
  duplicate: boolean
}
export type Period = {year: number; start: number; end: number}
export type Source = 'sample' | 'shopify_orders'
