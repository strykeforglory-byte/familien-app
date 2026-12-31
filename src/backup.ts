import { taskPersons } from './logic/calendar'
import type { Store } from './store/types'
import type { CalendarEvent, Data, Entry, Extra, Household, Person, Recipe, Shop, ShopItem, Task } from './types'

/** Used for backups and for bringing in prepared data. Everything except `app` is optional. */
export interface FamilyFile {
  app: 'familien-app'
  version: 1
  household?: Partial<Pick<Household, 'name' | 'slots' | 'staples' | 'foodShop'>>
  persons?: Person[]
  recipes?: Recipe[]
  entries?: Entry[]
  extras?: Extra[]
  events?: CalendarEvent[]
  tasks?: Task[]
  shops?: Shop[]
  shopItems?: ShopItem[]
}

export function exportFile(data: Data): FamilyFile {
  const { name, slots, staples, foodShop } = data.household
  return { app: 'familien-app', version: 1, household: { name, slots, staples, foodShop }, persons: data.persons, recipes: data.recipes, entries: data.entries, extras: data.extras, events: data.events, tasks: data.tasks, shops: data.shops, shopItems: data.shopItems }
}

/**
 * Adds the content of a file; items with the same id are replaced, everything else stays.
 * Events in hand-written files may name a person instead of using the id.
 */
export function importFile(text: string, store: Store, known: Person[] = []): string {
  let file: FamilyFile
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error('Das ist keine Datei der Familien-App.')
  }
  if (file?.app !== 'familien-app' || file.version !== 1) throw new Error('Das ist keine Datei der Familien-App.')
  const lists = [['persons', 'Personen'], ['recipes', 'Rezepte'], ['entries', 'Planeinträge'], ['extras', 'eigene Einträge'], ['events', 'Termine'], ['tasks', 'Aufgaben'], ['shops', 'Einkaufslisten'], ['shopItems', 'Zuordnungen zu Geschäften']] as const
  for (const [key] of lists) {
    const list: unknown = file[key]
    if (list !== undefined && !(Array.isArray(list) && list.every((x) => typeof x?.id === 'string' && x.id && !x.id.includes('/')))) throw new Error('Die Datei ist beschädigt.')
  }
  if (file.household) store.updateHousehold(file.household)
  // Defaults keep hand-written files short.
  if (file.persons?.length) store.save('persons', ...file.persons.map((p) => ({ ...p, portion: p.portion ?? (p.kind === 'child' ? 0.5 : 1), likes: p.likes ?? [], avoids: p.avoids ?? [], except: p.except ?? [] })))
  // Photos are not part of the file.
  if (file.recipes?.length) store.save('recipes', ...file.recipes)
  if (file.entries?.length) store.save('entries', ...file.entries)
  if (file.extras?.length) store.save('extras', ...file.extras)
  const persons = [...(file.persons ?? []), ...known]
  const idOf = (ref: string) => (persons.find((p) => p.id === ref) ?? persons.find((p) => p.name.toLowerCase() === ref.toLowerCase()))?.id ?? ref
  if (file.events?.length) {
    store.save('events', ...file.events.map((e) => ({
      ...e, persons: (e.persons ?? []).map(idOf), pack: e.pack ?? [],
      ...(e.bring && { bring: idOf(e.bring) }), ...(e.fetch && { fetch: idOf(e.fetch) }),
    })))
  }
  if (file.tasks?.length) store.save('tasks', ...file.tasks.map(({ person, ...t }) => ({ ...t, done: t.done ?? false, createdAt: t.createdAt ?? Date.now(), persons: taskPersons({ ...t, person }).map(idOf) })))
  if (file.shops?.length) store.save('shops', ...file.shops)
  if (file.shopItems?.length) store.save('shopItems', ...file.shopItems)
  return lists.filter(([k]) => file[k]?.length).map(([k, label]) => `${file[k]!.length} ${label}`).join(', ') || 'Einstellungen'
}
