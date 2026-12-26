import type { Amounts, Data, Entry, Extra, Household, Person, Recipe } from '../types'

/** Collections inside a household. */
export interface Collections {
  persons: Person
  recipes: Recipe
  entries: Entry
  extras: Extra
}
export type CollectionName = keyof Collections

/**
 * Data access for one household. Writes apply locally at once and sync in the background,
 * so callers never wait for the network.
 */
export interface Store {
  subscribe(onData: (data: Data) => void, onError: (e: Error) => void): () => void
  save<K extends CollectionName>(name: K, ...items: Collections[K][]): void
  remove(name: CollectionName, ...ids: string[]): void
  updateHousehold(change: Partial<Pick<Household, 'name' | 'slots' | 'staples'>>): void
  /** Marks amounts as bought for a week; null unticks. */
  setCheck(monday: string, key: string, amounts: Amounts | null): void
  getPhoto(recipeId: string): Promise<string | null>
  setPhoto(recipeId: string, dataUrl: string | null): void
}
