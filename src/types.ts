export type Meal = 'lunch' | 'dinner'
export const MEALS: Meal[] = ['lunch', 'dinner']
export const MEAL_LABEL: Record<Meal, string> = { lunch: 'Mittag', dinner: 'Abend' }

export interface Person {
  id: string
  name: string
  kind: 'adult' | 'child'
  /** Portion size relative to an adult (1 = full portion). */
  portion: number
  likes: string[]
  avoids: string[]
  /** Exceptions to `avoids`, e.g. avoids "Fisch" except "Fischstäbchen". */
  except: string[]
}

export interface Ingredient {
  name: string
  amount?: number
  unit?: string
}

export type Rating = 'likes' | 'dislikes'

export interface Recipe {
  id: string
  name: string
  servings: number
  minutes?: number
  ingredients: Ingredient[]
  steps: string
  tags: string[]
  link?: string
  hasPhoto?: boolean
  /** Explicit verdict per person id; wins over the person's general preferences. */
  ratings?: Record<string, Rating>
}

/** One dish in the plan. A meal can have several, each with its own eaters. */
export interface Entry {
  id: string
  date: string // YYYY-MM-DD
  meal: Meal
  title: string
  recipeId?: string
  eaters: string[]
  guests: number
}

/** Manually added shopping item. */
export interface Extra {
  id: string
  text: string
  done: boolean
  createdAt: number
}

export interface Household {
  id: string
  name: string
  members: string[]
  /** Weekdays (0 = Monday) on which each meal is planned by default. */
  slots: Record<Meal, number[]>
  /** Staples that are usually at home; listed separately when shopping. */
  staples: string[]
}

/** Amounts per unit. Pieces use the unit "Stück". */
export type Amounts = Record<string, number>
export type WeekChecks = Record<string, Amounts>

export interface Data {
  household: Household
  persons: Person[]
  recipes: Recipe[]
  entries: Entry[]
  extras: Extra[]
  /** Keyed by the Monday of the week, then by ingredient key. */
  checks: Record<string, WeekChecks>
}

export const DEFAULT_SLOTS: Household['slots'] = { lunch: [5, 6], dinner: [0, 1, 2, 3, 4, 5, 6] }
export const DEFAULT_STAPLES = [
  'Salz', 'Pfeffer', 'Öl', 'Olivenöl', 'Essig', 'Mehl', 'Zucker', 'Staubzucker', 'Vanillezucker',
  'Backpulver', 'Zimt', 'Paprikapulver', 'Oregano', 'Muskatnuss', 'Suppenwürfel',
]
