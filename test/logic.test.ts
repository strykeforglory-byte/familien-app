import { describe, expect, it } from 'vitest'
import { addDays, mondayOf, weekDays, weekday } from '../src/logic/dates'
import { fit } from '../src/logic/fit'
import { formatIngredient, ingredientKey, parseIngredient } from '../src/logic/ingredients'
import { shopFinder, shopItemId, SOME, shoppingList } from '../src/logic/shopping'
import { isNewDish, suggestWeek } from '../src/logic/suggest'
import { SEED_RECIPES } from '../src/seed'
import { DEFAULT_SLOTS, DEFAULT_STAPLES, type Data, type Entry, type Person, type Recipe } from '../src/types'

const person = (id: string, kind: Person['kind'], likes: string[] = [], avoids: string[] = [], except: string[] = []): Person =>
  ({ id, name: id, kind, portion: kind === 'child' ? 0.5 : 1, likes, avoids, except })
const adultA = person('a', 'adult')
const adultB = person('b', 'adult')
// Invented preferences, chosen to cover the rules; no real family data in this public repository.
const kid1 = person('k1', 'child', ['Pizza', 'Kartoffeln', 'Mais', 'Lasagne', 'Curry'], ['Fisch'], ['Fischstäbchen'])
const kid2 = person('k2', 'child', ['Suppe', 'Brokkoli', 'Wraps', 'Spätzle'], ['Kartoffeln'])
const family = [adultA, adultB, kid1, kid2]
const seed = (slug: string) => SEED_RECIPES.find((r) => r.id === `start-${slug}`)!
const recipe = (id: string, ingredients: Recipe['ingredients'], servings = 2): Recipe => ({ id, name: id, servings, ingredients, steps: '', tags: [] })
const entry = (id: string, date: string, recipeId: string, eaters = ['a', 'b'], guests = 0): Entry => ({ id, date, meal: 'dinner', title: recipeId, recipeId, eaters, guests })

const data = (over: Partial<Data> = {}): Data => ({
  household: { id: 'h', name: 'Test', members: [], slots: DEFAULT_SLOTS, staples: DEFAULT_STAPLES },
  persons: family, recipes: SEED_RECIPES, entries: [], extras: [], checks: {}, events: [], tasks: [], shops: [], shopItems: [], devices: [], packed: {}, ...over,
})
function rng(seedValue: number) {
  let s = seedValue
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
}

describe('dates', () => {
  it('starts weeks on Monday, also across year and DST changes', () => {
    expect(mondayOf('2027-01-03')).toBe('2026-12-28')
    expect(weekday('2026-12-26')).toBe(5)
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29')
    expect(weekDays('2026-12-28')).toHaveLength(7)
  })
})

describe('ingredients', () => {
  it.each([
    ['500 g Kartoffeln', { name: 'Kartoffeln', amount: 500, unit: 'g' }],
    ['500g Kartoffeln', { name: 'Kartoffeln', amount: 500, unit: 'g' }],
    ['1,5 l Milch', { name: 'Milch', amount: 1.5, unit: 'l' }],
    ['½ Bund Petersilie', { name: 'Petersilie', amount: 0.5, unit: 'Bund' }],
    ['1 1/2 TL Salz', { name: 'Salz', amount: 1.5, unit: 'TL' }],
    ['1½ Zitronen', { name: 'Zitronen', amount: 1.5 }],
    ['2 Pkg. Pizzateig', { name: 'Pizzateig', amount: 2, unit: 'Pkg.' }],
    ['2 Eier', { name: 'Eier', amount: 2 }],
    ['1 Glasnudelpackung', { name: 'Glasnudelpackung', amount: 1 }],
    ['Salz', { name: 'Salz' }],
  ])('parses %s', (line, expected) => expect(parseIngredient(line)).toEqual(expected))

  it('round-trips the text form used in the editor', () => {
    for (const r of SEED_RECIPES) for (const i of r.ingredients) expect(parseIngredient(formatIngredient(i))).toEqual(i)
  })
  it('treats singular and plural as the same ingredient', () => {
    expect(ingredientKey('Zwiebel')).toBe(ingredientKey('Zwiebeln'))
    expect(ingredientKey('Ei')).toBe(ingredientKey('Eier'))
  })
})

describe('fit', () => {
  it('respects avoided food, exceptions and liked parts', () => {
    expect(fit(seed('pizza'), kid1).status).toBe('likes')
    expect(fit(seed('fischstaebchen'), kid1).status).toBe('likes')
    expect(fit(seed('lachs'), kid1).status).toBe('dislikes')
    expect(fit(seed('eierreis'), kid1)).toEqual({ status: 'partly', parts: ['Mais'] })
    expect(fit(seed('steak'), person('x', 'child', ['Süßkartoffeln']))).toEqual({ status: 'partly', parts: ['Süßkartoffeln'] })
    expect(fit(seed('gulasch'), kid2).status).toBe('dislikes')
    expect(fit(seed('milchreis'), kid1).status).toBe('unknown')
  })
  it('finds words inside German compounds', () => {
    const likes = (term: string, name: string) => fit({ ...seed('lachs'), name, tags: [], ingredients: [] }, person('x', 'child', [term])).status === 'likes'
    expect(likes('Nudeln', 'Butternudeln')).toBe(true)
    expect(likes('Nudeln', 'Nudelauflauf')).toBe(true)
    expect(likes('Eis', 'Reis')).toBe(false)
    expect(likes('Reis', 'Preiselbeeren')).toBe(false)
  })
  it('lets an explicit rating win', () => {
    expect(fit({ ...seed('lachs'), ratings: { k1: 'likes' } }, kid1).status).toBe('likes')
  })
})

describe('shopping list', () => {
  const week = '2026-12-28'
  const potatoes = recipe('p', [{ name: 'Kartoffeln', amount: 1, unit: 'kg' }, { name: 'Zwiebel', amount: 1 }, { name: 'Salz' }])
  const soup = recipe('s', [{ name: 'Kartoffeln', amount: 500, unit: 'g' }, { name: 'Zwiebeln', amount: 2 }])
  const list = (entries: Entry[], checks = {}, from = week) => shoppingList(entries, [potatoes, soup], family, checks, ['Salz'], from)
  const find = (items: ReturnType<typeof list>, name: string) => items.find((i) => i.name === name)!

  it('adds up equal ingredients across units and spelling', () => {
    const items = list([entry('1', week, 'p'), entry('2', week, 's')])
    expect(find(items, 'Kartoffeln').amounts).toEqual({ g: 1500 })
    expect(find(items, 'Zwiebel').amounts).toEqual({ Stück: 3 })
    expect(find(items, 'Salz')).toMatchObject({ staple: true, amounts: { [SOME]: 1 } })
  })
  it('scales with eaters and guests', () => {
    expect(find(list([entry('1', week, 'p', ['a', 'k1', 'k2'], 2)]), 'Kartoffeln').amounts).toEqual({ g: 2000 })
    expect(list([entry('1', week, 'p', [])])).toEqual([])
  })
  it('reopens a ticked item only for the additional amount', () => {
    const checks = { kartoffel: { g: 1000 } }
    expect(find(list([entry('1', week, 'p')], checks), 'Kartoffeln').done).toBe(true)
    const more = find(list([entry('1', week, 'p'), entry('2', week, 's')], checks), 'Kartoffeln')
    expect(more).toMatchObject({ done: false, more: true, amounts: { g: 500 } })
  })
  it('drops past meals but still counts what was bought for them', () => {
    const past = entry('1', week, 'p')
    const next = entry('2', addDays(week, 3), 's')
    const from = addDays(week, 2)
    expect(find(list([past, next], {}, from), 'Kartoffeln').amounts).toEqual({ g: 500 })
    expect(find(list([past, next], { kartoffel: { g: 1000 } }, from), 'Kartoffeln')).toMatchObject({ done: false, amounts: { g: 500 } })
    expect(list([past], {}, from)).toEqual([])
  })
})

describe('weekly suggestion', () => {
  const monday = '2027-01-04'
  it('fills every open slot with 1 to 2 new dishes and no repeats', () => {
    for (let i = 1; i <= 50; i++) {
      const s = suggestWeek(data(), monday, monday, rng(i))
      expect(s).toHaveLength(9)
      expect(new Set(s.map((x) => x.recipe.id)).size).toBe(9)
      const fresh = s.filter((x) => isNewDish(x.recipe, data())).length
      expect(fresh).toBeGreaterThanOrEqual(1)
      expect(fresh).toBeLessThanOrEqual(2)
      expect(s.filter((x) => x.recipe.tags.includes('Süß')).length).toBeLessThanOrEqual(2)
    }
  })
  it('keeps planned meals and skips past days', () => {
    const planned = entry('1', addDays(monday, 4), 'start-pizza')
    const s = suggestWeek(data({ entries: [planned] }), monday, addDays(monday, 3), rng(7))
    expect(s.map((x) => `${x.date} ${x.meal}`)).toEqual(['2027-01-07 dinner', '2027-01-09 lunch', '2027-01-09 dinner', '2027-01-10 lunch', '2027-01-10 dinner'])
    expect(s.some((x) => x.recipe.id === 'start-pizza')).toBe(false)
  })
  it('copes with an empty recipe list', () => expect(suggestWeek(data({ recipes: [] }), monday, monday, rng(1))).toEqual([]))
})

describe('starter recipes', () => {
  it('are complete and unique', () => {
    expect(SEED_RECIPES.length).toBeGreaterThanOrEqual(30)
    expect(new Set(SEED_RECIPES.map((r) => r.id)).size).toBe(SEED_RECIPES.length)
    for (const r of SEED_RECIPES) {
      expect(r.steps.split('\n').length).toBeGreaterThan(1)
      expect(r.ingredients.length).toBeGreaterThan(3)
    }
  })
})

describe('shops', () => {
  const shops = [{ id: 'a', name: 'A', createdAt: 1 }, { id: 'b', name: 'B', createdAt: 2 }]
  const household = { ...data().household, foodShop: 'a' }
  it('leaves everything without a shop until there are some', () => {
    const find = shopFinder(data())
    expect([find.ofExtra({}), find.ofIngredient('milch')]).toEqual(['', ''])
  })
  it('puts ingredients on the usual list unless one was chosen', () => {
    const find = shopFinder({ shops, household, shopItems: [{ id: shopItemId('erdäpfel (fest)/2.'), shop: 'b' }, { id: 'salz', shop: '' }] })
    expect([find.ofIngredient('milch'), find.ofIngredient('erdäpfel (fest)/2.'), find.ofIngredient('salz')]).toEqual(['a', 'b', ''])
    expect(shopItemId('erdäpfel (fest)/2.')).not.toContain('/')
  })
  it('keeps things visible when their shop is removed', () => {
    const find = shopFinder({ shops: [shops[0]], household, shopItems: [{ id: 'milch', shop: 'b' }] })
    expect([find.ofExtra({ shop: 'b' }), find.ofIngredient('milch')]).toEqual(['', 'a'])
  })
})
