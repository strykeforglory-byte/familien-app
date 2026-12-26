import type { Ingredient } from '../types'

const UNITS: Record<string, string> = {
  g: 'g', gramm: 'g', kg: 'kg', dag: 'dag', ml: 'ml', cl: 'cl', l: 'l', liter: 'l',
  el: 'EL', tl: 'TL', stk: 'Stück', stück: 'Stück', pkg: 'Pkg.', packung: 'Pkg.', packungen: 'Pkg.', päckchen: 'Pkg.',
  dose: 'Dose', dosen: 'Dose', glas: 'Glas', becher: 'Becher', bund: 'Bund', prise: 'Prise', prisen: 'Prise',
  scheibe: 'Scheibe', scheiben: 'Scheibe', blatt: 'Blatt', blätter: 'Blatt', zehe: 'Zehe', zehen: 'Zehe',
  würfel: 'Würfel', handvoll: 'Handvoll',
}
const PLURAL: Record<string, string> = { Dose: 'Dosen', Glas: 'Gläser', Prise: 'Prisen', Scheibe: 'Scheiben', Blatt: 'Blätter', Zehe: 'Zehen' }
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }
/** Pieces, also for ingredients without a unit ("3 Zwiebeln"). */
export const PIECE = 'Stück'
/** Units that can be added up once converted. */
const BASE: Record<string, [string, number]> = { kg: ['g', 1000], dag: ['g', 10], l: ['ml', 1000], cl: ['ml', 10] }

const AMOUNT = /^(\d+\s*[½¼¾⅓⅔]|\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*/

function parseAmount(s: string): number {
  let total = 0
  for (const part of s.replace(/([½¼¾⅓⅔])/, ' $1').trim().split(/\s+/)) {
    if (part in FRACTIONS) total += FRACTIONS[part]
    else if (part.includes('/')) {
      const [a, b] = part.split('/').map(Number)
      total += b ? a / b : 0
    } else total += Number(part.replace(',', '.'))
  }
  return total
}

/** Parses one line such as "500 g Kartoffeln", "½ Bund Petersilie", "2 Eier" or "Salz". */
export function parseIngredient(line: string): Ingredient | null {
  let rest = line.trim().replace(/^[-•*]\s*/, '')
  if (!rest) return null
  const m = AMOUNT.exec(rest)
  if (!m) return { name: rest }
  const after = rest.slice(m[0].length)
  if (!after) return { name: rest }
  const amount = parseAmount(m[1])
  rest = after
  const u = /^([a-zäöüß]+)\.?\s+(.+)$/i.exec(rest)
  const unit = u && UNITS[u[1].toLowerCase()]
  return unit ? { name: u[2].trim(), amount, unit } : { name: rest, amount }
}

export const parseIngredients = (text: string): Ingredient[] =>
  text.split('\n').map(parseIngredient).filter((i): i is Ingredient => i !== null)

const number = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

export function formatAmount(amount: number | undefined, unit = ''): string {
  if (amount === undefined) return ''
  if (unit === 'g' && amount >= 1000) return `${number(amount / 1000)} kg`
  if (unit === 'ml' && amount >= 1000) return `${number(amount / 1000)} l`
  const n = unit === 'g' || unit === 'ml' ? Math.round(amount) : Math.round(amount * 4) / 4 || amount
  return `${number(n)}${unit ? ` ${n > 1 ? (PLURAL[unit] ?? unit) : unit}` : ''}`
}

export const formatIngredient = (i: Ingredient) => [formatAmount(i.amount, i.unit), i.name].filter(Boolean).join(' ')

export function toBase(amount: number, unit = PIECE): [number, string] {
  const b = BASE[unit]
  return b ? [amount * b[1], b[0]] : [amount, unit]
}

/** Same key for singular and plural, so "1 Zwiebel" and "2 Zwiebeln" are added up. */
export function ingredientKey(name: string): string {
  const s = name.trim().toLowerCase().replace(/\s+/g, ' ')
  if (s === 'ei') return 'eier'
  return s.length > 4 ? s.replace(/n$/, '') : s
}
