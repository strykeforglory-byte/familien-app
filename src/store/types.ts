import type { Amounts, CalendarEvent, Data, Device, Entry, Extra, Household, Person, Recipe, Shop, ShopItem, Task } from '../types'

/** Collections inside a household. */
export interface Collections {
  persons: Person
  recipes: Recipe
  entries: Entry
  extras: Extra
  events: CalendarEvent
  tasks: Task
  shops: Shop
  shopItems: ShopItem
  devices: Device
}
export type CollectionName = keyof Collections

/**
 * Data access for one household. Writes apply locally at once and sync in the background,
 * so callers never wait for the network.
 */
export interface Store {
  /** `synced` is false while the data may be older than what the others see. */
  subscribe(onData: (data: Data, synced: boolean) => void, onError: (e: Error) => void): () => void
  save<K extends CollectionName>(name: K, ...items: Collections[K][]): void
  remove(name: CollectionName, ...ids: string[]): void
  updateHousehold(change: Partial<Pick<Household, 'name' | 'slots' | 'staples' | 'foodShop'>>): void
  /** Marks amounts as bought for a week; null unticks. */
  setCheck(monday: string, key: string, amounts: Amounts | null): void
  setPacked(date: string, key: string, packed: boolean): void
  getPhoto(recipeId: string): Promise<string | null>
  setPhoto(recipeId: string, dataUrl: string | null): void
}
