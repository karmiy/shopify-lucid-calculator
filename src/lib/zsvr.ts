import type {Material} from './types'

const labels: Record<Material, readonly [string, string, string]> = {
  glass: ['10000', 'Glass', 'Glas'],
  paper: ['20000', 'Paper, paperboard and cardboard (PPK)', 'Papier, Pappe, Karton (PPK)'],
  ferrous: ['30000', 'Ferrous metals', 'Eisenmetalle'],
  aluminium: ['40000', 'Aluminium', 'Aluminium'],
  plastic: ['50000', 'Plastics', 'Kunststoffe'],
  carton: ['60000', 'Beverage cartons', 'Getränkekartonverpackungen'],
  composite: ['70000', 'Other composite packaging', 'Sonstige Verbundverpackungen'],
  other: ['80000', 'Other materials', 'Sonstige Materialien'],
}
export const materialKeys = Object.keys(labels) as Material[]
export const regime = (year: number) => year >= 2027 ? 2027 : 2026
export function materials(year: number) {
  return materialKeys.map(key => {
    const [code, en, de] = key === 'carton' && regime(year) === 2027
      ? ['68000', 'Liquid cartons', 'Flüssigkeitskartons'] as const : labels[key]
    return {key, code, en, de}
  })
}
