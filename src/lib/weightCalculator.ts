import {materialKeys, materials} from './zsvr'
import type {Material, Order, Weights} from './types'

export const emptyWeights: Weights = {confirmed: false, grams: {}}
export const presets = {sleeve: {paper: '10'}, bag: {plastic: '5'}} as const

export function parseMilligrams(value: string): bigint | null {
  const input = value.trim()
  if (!input) return 0n
  if (!/^\d+(?:[.,]\d{1,3})?$/.test(input)) return null
  const [whole = '0', fraction = ''] = input.split(/[.,]/)
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'))
}

export function formatThousandths(value: bigint) {
  return String(value / 1000n) + '.' + String(value % 1000n).padStart(3, '0')
}
export const kg = (mass_mg: bigint) => formatThousandths((mass_mg + 500n) / 1000n)
export const bandFor = (units: bigint, small: number, medium: number) =>
  units <= BigInt(small) ? 0 : units <= BigInt(medium) ? 1 : 2

export function calculateWeights(orders: Order[], primary: ReadonlyMap<string, Weights>, bands: readonly Weights[],
  bounds: readonly [number, number], overrides: ReadonlyMap<string, Weights>, year: number) {
  const zero = () => new Map<Material, bigint>(materialKeys.map(key => [key, 0n]))
  const primary_mg = zero()
  const tare_mg = zero()
  const mappings = new Map<string, Set<string>>()
  let complete = true
  let units = 0n
  const validBounds = bounds.every(value => Number.isSafeInteger(value) && value > 0) && bounds[0] < bounds[1]

  function add(totals: Map<Material, bigint>, weights: Weights | undefined, quantity: bigint) {
    if (!weights?.confirmed) complete = false
    for (const key of materialKeys) {
      const weight_mg = parseMilligrams(weights?.grams[key] ?? '')
      if (weight_mg === null) complete = false
      else totals.set(key, (totals.get(key) ?? 0n) + weight_mg * quantity)
    }
  }

  for (const order of orders) {
    let count = 0n
    for (const line of order.lines) {
      const quantity = BigInt(line.quantity)
      count += quantity
      const names = mappings.get(line.key) ?? new Set<string>()
      if (line.name) names.add(line.name)
      mappings.set(line.key, names)
      add(primary_mg, primary.get(line.key), quantity)
    }
    if (!count) continue
    units += count
    const tare = overrides.get(order.name) ?? (validBounds ? bands[bandFor(count, ...bounds)] : undefined)
    add(tare_mg, tare, 1n)
  }

  const rows = materials(year).map(material => {
    const primaryMass_mg = primary_mg.get(material.key) ?? 0n
    const tareMass_mg = tare_mg.get(material.key) ?? 0n
    const mass_mg = primaryMass_mg + tareMass_mg
    return {...material, primaryMass_mg, tareMass_mg, total_kg: kg(mass_mg), roundsToZero: mass_mg > 0n && mass_mg < 500n}
  })
  return {rows, units, mappings, complete, validBounds}
}
export type MaterialRow = ReturnType<typeof calculateWeights>['rows'][number]

export function exportBlockers(state: {
  units: bigint; complete: boolean; validBounds: boolean; quarantine: boolean
  period: boolean; coverage: boolean; carton: boolean
}) {
  const blockers = [
    !state.units && 'noUnits',
    (!state.complete || !state.validBounds) && 'weightGate',
    !state.quarantine && 'quarantineGate',
    !state.period && 'periodGate',
    !state.coverage && 'coverageGate',
    !state.carton && 'cartonGate',
  ] as const
  return blockers.filter(value => value !== false)
}
