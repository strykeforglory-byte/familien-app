import type { Data, Entry, Meal, Person, Recipe } from '../types'
import { MEALS } from '../types'
import { addDays, weekDays, weekday } from './dates'
import { fit } from './fit'

/** Tags that describe the main component; used to avoid the same thing two days in a row. */
export const MAIN_TAGS = ['Nudeln', 'Reis', 'Kartoffeln', 'Huhn', 'Fleisch', 'Fisch', 'Suppe', 'Süß', 'Brot']
export const NOT_A_MEAL = 'Beilage'

export interface Slot {
  date: string
  meal: Meal
}
export interface Suggestion extends Slot {
  recipe: Recipe
  isNew: boolean
}

type Rng = () => number

export function openSlots(data: Data, monday: string, from: string): Slot[] {
  return weekDays(monday)
    .filter((date) => date >= from)
    .flatMap((date) => MEALS.filter((meal) => data.household.slots[meal].includes(weekday(date))).map((meal) => ({ date, meal })))
    .filter((s) => !data.entries.some((e) => e.date === s.date && e.meal === s.meal))
}

/** New for the children: nobody is known to like it and it was never on the plan. */
export function isNewDish(recipe: Recipe, data: Data): boolean {
  const kids = data.persons.filter((p) => p.kind === 'child')
  const judges = kids.length ? kids : data.persons
  return !judges.some((p) => fit(recipe, p).status === 'likes') && !data.entries.some((e) => e.recipeId === recipe.id)
}

const POINTS = {
  child: { likes: 3, partly: 1.5, unknown: 0, dislikes: -4 },
  adult: { likes: 1, partly: 0.5, unknown: 0, dislikes: -4 },
}

const mainTags = (r: Recipe) => r.tags.filter((t) => MAIN_TAGS.includes(t))

function score(recipe: Recipe, slot: Slot, eaters: Person[], planned: Suggestion[], data: Data, rng: Rng): number {
  let s = rng() * 2
  for (const p of eaters) s += POINTS[p.kind][fit(recipe, p).status]

  const recent = (e: Entry) => e.recipeId === recipe.id && e.date >= addDays(slot.date, -14) && e.date <= addDays(slot.date, 14)
  if (data.entries.some(recent)) s -= 6

  const near = [addDays(slot.date, -1), slot.date, addDays(slot.date, 1)]
  const recipes = new Map(data.recipes.map((r) => [r.id, r]))
  const neighbours = [
    ...planned.filter((p) => near.includes(p.date)).map((p) => p.recipe),
    ...data.entries.filter((e) => near.includes(e.date)).map((e) => (e.recipeId ? recipes.get(e.recipeId) : undefined)),
  ]
  for (const n of neighbours) if (n && mainTags(n).some((t) => recipe.tags.includes(t))) s -= 2

  if (weekday(slot.date) < 5 && recipe.tags.includes('schnell')) s += 1
  if (recipe.tags.includes('Süß') && planned.some((p) => p.recipe.tags.includes('Süß'))) s -= 5
  return s
}

/** Best dish for one slot; `exclude` holds recipe ids that must not come back. */
export function suggestOne(slot: Slot, data: Data, planned: Suggestion[], exclude: Set<string>, wantNew: boolean | undefined, rng: Rng = Math.random): Suggestion | undefined {
  const used = new Set([...exclude, ...planned.map((p) => p.recipe.id)])
  const all = data.recipes.filter((r) => !r.tags.includes(NOT_A_MEAL) && !used.has(r.id)).map((recipe) => ({ recipe, isNew: isNewDish(recipe, data) }))
  const matching = wantNew === undefined ? all : all.filter((c) => c.isNew === wantNew)
  const pool = matching.length ? matching : all
  let best: Suggestion | undefined
  let bestScore = -Infinity
  for (const c of pool) {
    const s = score(c.recipe, slot, data.persons, planned, data, rng)
    if (s > bestScore) [best, bestScore] = [{ ...slot, ...c }, s]
  }
  return best
}

/** Mostly familiar dishes, plus one or two new ones per week. */
export function suggestWeek(data: Data, monday: string, from: string, rng: Rng = Math.random): Suggestion[] {
  const slots = openSlots(data, monday, from)
  const newCount = slots.length >= 5 ? 2 : slots.length >= 2 ? 1 : 0
  const newSlots = new Set<number>()
  while (newSlots.size < newCount) newSlots.add(Math.floor(rng() * slots.length))
  const planned: Suggestion[] = []
  slots.forEach((slot, i) => {
    const s = suggestOne(slot, data, planned, new Set(), newSlots.has(i), rng)
    if (s) planned.push(s)
  })
  return planned
}
