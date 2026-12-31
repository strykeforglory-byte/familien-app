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
  /** Colour in the calendar (#rrggbb). Without one, a colour is picked by position. */
  color?: string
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
  /** The shop's list this is on; none or an unknown one = no particular shop. */
  shop?: string
}

/** A shop with its own shopping list. */
export interface Shop {
  id: string
  name: string
  createdAt: number
}

/** Remembers for an ingredient of the weekly plan where it is bought. The id is made by `shopItemId`. */
export interface ShopItem {
  id: string
  /** Empty = no particular shop. */
  shop: string
}

export interface PackItem {
  what: string
  /** Weekdays (0 = Monday) of a weekly event on which this is needed; none = every time. */
  weekdays?: number[]
}

/** Changes to a repeating event on one day. */
export interface DayChange {
  off?: boolean
  start?: string
  end?: string
  bring?: string
  fetch?: string
  /** Additional things for this day only. */
  pack?: string[]
}

export interface CalendarEvent {
  id: string
  title: string
  persons: string[]
  /** The day, or the first day of a longer or weekly event (YYYY-MM-DD). */
  date: string
  /** Last day of a single event that takes several days. */
  endDate?: string
  /** HH:MM; without a start the event takes the whole day. */
  start?: string
  end?: string
  /** Weekly on these days (0 = Monday); none = single event. */
  weekdays?: number[]
  /** Last possible day of a weekly event. */
  until?: string
  /** Weekly events can pause on public holidays, or on those and in the school holidays. */
  pause?: 'holidays' | 'school'
  place?: string
  note?: string
  /** Who takes the children there and picks them up: a person id, "?" = still open, empty = not needed. */
  bring?: string
  fetch?: string
  pack: PackItem[]
  days?: Record<string, DayChange>
}

export interface Task {
  id: string
  title: string
  due?: string
  persons?: string[]
  /** Older tasks have at most one person. Read both with `taskPersons`. */
  person?: string
  done: boolean
  createdAt: number
}

/** A phone that receives reminders. The keys belong to its push subscription. */
export interface Device {
  id: string
  label: string
  endpoint: string
  p256dh: string
  auth: string
  /** HH:MM; empty = off. */
  evening: string
  morning: string
}

export interface Household {
  id: string
  name: string
  members: string[]
  /** Weekdays (0 = Monday) on which each meal is planned by default. */
  slots: Record<Meal, number[]>
  /** Staples that are usually at home; listed separately when shopping. */
  staples: string[]
  /** Ingredients of the weekly plan go on this shop's list unless a ShopItem says otherwise. */
  foodShop?: string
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
  events: CalendarEvent[]
  tasks: Task[]
  shops: Shop[]
  shopItems: ShopItem[]
  devices: Device[]
  /** Ticked things to pack: by day, then by event and thing. */
  packed: Record<string, Record<string, true>>
}

export const DEFAULT_SLOTS: Household['slots'] = { lunch: [5, 6], dinner: [0, 1, 2, 3, 4, 5, 6] }
export const DEFAULT_STAPLES = [
  'Salz', 'Pfeffer', 'Öl', 'Olivenöl', 'Essig', 'Mehl', 'Zucker', 'Staubzucker', 'Vanillezucker',
  'Backpulver', 'Zimt', 'Paprikapulver', 'Oregano', 'Muskatnuss', 'Suppenwürfel',
]
