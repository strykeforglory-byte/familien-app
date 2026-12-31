import type { Amounts, Data, Entry, Person, Recipe, WeekChecks } from '../types'
import { ingredientKey, toBase } from './ingredients'

export interface ShoppingItem {
  key: string
  name: string
  /** What still has to be bought, or the full amount once done. */
  amounts: Amounts
  /** Needed for the whole week; stored when the item is ticked. */
  need: Amounts
  done: boolean
  /** Bought once already, but the plan now needs more. */
  more: boolean
  staple: boolean
  dishes: string[]
}

const EPS = 1e-6
/** Marker unit for ingredients without an amount ("Salz"). */
export const SOME = 'etwas'

export function portions(entry: Entry, persons: Person[]): number {
  return persons.filter((p) => entry.eaters.includes(p.id)).reduce((sum, p) => sum + p.portion, 0) + entry.guests
}

/**
 * Shopping list for the given entries (one week).
 * Need is counted over the whole week, so what was bought for past meals stays accounted for.
 * What is left to buy never exceeds what the meals from `from` on require.
 */
export function shoppingList(entries: Entry[], recipes: Recipe[], persons: Person[], checks: WeekChecks, staples: string[], from: string): ShoppingItem[] {
  const byId = new Map(recipes.map((r) => [r.id, r]))
  const stapleKeys = new Set(staples.map(ingredientKey))
  const acc = new Map<string, { name: string; need: Amounts; ahead: Amounts; dishes: Set<string> }>()

  for (const entry of entries) {
    const recipe = entry.recipeId ? byId.get(entry.recipeId) : undefined
    const count = portions(entry, persons)
    if (!recipe || count === 0) continue
    const factor = count / (recipe.servings || 1)
    for (const ing of recipe.ingredients) {
      const key = ingredientKey(ing.name)
      if (!key) continue
      const item = acc.get(key) ?? { name: ing.name, need: {}, ahead: {}, dishes: new Set<string>() }
      acc.set(key, item)
      const [amount, unit] = ing.amount === undefined ? [1, SOME] : toBase(ing.amount * factor, ing.unit)
      item.need[unit] = unit === SOME ? 1 : (item.need[unit] ?? 0) + amount
      if (entry.date >= from) {
        item.ahead[unit] = unit === SOME ? 1 : (item.ahead[unit] ?? 0) + amount
        item.dishes.add(recipe.name)
      }
    }
  }

  const items: ShoppingItem[] = []
  for (const [key, { name, need, ahead, dishes }] of acc) {
    if (Object.keys(ahead).length === 0) continue
    const bought = checks[key]
    const open: Amounts = {}
    for (const [unit, amount] of Object.entries(ahead)) {
      const left = Math.min(amount, need[unit] - (bought?.[unit] ?? 0))
      if (left > EPS) open[unit] = left
    }
    const done = Object.keys(open).length === 0
    items.push({ key, name, need, amounts: done ? ahead : open, done, more: !done && !!bought, staple: stapleKeys.has(key), dishes: [...dishes] })
  }
  return items.sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/** Ingredient keys may contain characters that ids must not. */
export const shopItemId = (key: string) => encodeURIComponent(key)

/** Tells which shop's list something is on; '' = no particular shop, also if the shop was removed. */
export function shopFinder({ shops, shopItems, household }: Pick<Data, 'shops' | 'shopItems' | 'household'>) {
  const known = new Set(shops.map((s) => s.id))
  const chosen = new Map(shopItems.map((i) => [i.id, i.shop]))
  const check = (id?: string) => (id && known.has(id) ? id : '')
  return {
    ofExtra: (x: { shop?: string }) => check(x.shop),
    ofIngredient: (key: string) => {
      const own = chosen.get(shopItemId(key))
      // Things from a removed shop go back to where ingredients normally are.
      return own === '' || (own && known.has(own)) ? own : check(household.foodShop)
    },
  }
}
