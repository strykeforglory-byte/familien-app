import type { Store } from './store/types'
import type { Data, Entry, Extra, Household, Person, Recipe } from './types'

/** Used for backups and for bringing in prepared data. Everything except `app` is optional. */
export interface FamilyFile {
  app: 'familien-app'
  version: 1
  household?: Partial<Pick<Household, 'name' | 'slots' | 'staples'>>
  persons?: Person[]
  recipes?: Recipe[]
  entries?: Entry[]
  extras?: Extra[]
}

export function exportFile(data: Data): FamilyFile {
  const { name, slots, staples } = data.household
  return { app: 'familien-app', version: 1, household: { name, slots, staples }, persons: data.persons, recipes: data.recipes, entries: data.entries, extras: data.extras }
}

/** Adds the content of a file; items with the same id are replaced, everything else stays. */
export function importFile(text: string, store: Store): string {
  let file: FamilyFile
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error('Das ist keine Datei der Familien-App.')
  }
  if (file?.app !== 'familien-app' || file.version !== 1) throw new Error('Das ist keine Datei der Familien-App.')
  const lists = [['persons', 'Personen'], ['recipes', 'Rezepte'], ['entries', 'Planeinträge'], ['extras', 'eigene Einträge']] as const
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
  return lists.filter(([k]) => file[k]?.length).map(([k, label]) => `${file[k]!.length} ${label}`).join(', ') || 'Einstellungen'
}
