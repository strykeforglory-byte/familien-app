import {
  collection, deleteDoc, deleteField, doc, FieldPath, getDoc, onSnapshot, query, setDoc, updateDoc, where, writeBatch,
  type Firestore, type Query, type SnapshotMetadata,
} from 'firebase/firestore'
import { addDays, today } from '../logic/dates'
import type { Data, Household, WeekChecks } from '../types'
import type { CollectionName, Store } from './types'

/** Older plans are not loaded; this is enough for "recently eaten". */
const HISTORY_DAYS = 90
const PACKED_DAYS = 7

export function firestoreStore(db: Firestore, householdId: string, onWriteError: (e: Error) => void): Store {
  const root = doc(db, 'households', householdId)
  const col = (name: string) => collection(root, name)
  // Offline, these promises stay pending until the connection is back, so they are never awaited.
  const run = (p: Promise<unknown>) => void p.catch(onWriteError)

  return {
    subscribe(onData, onError) {
      // The calendar must not keep the plan or shopping list waiting, e.g. on the first start without reception.
      const parts: Partial<Data> = { events: [], tasks: [], shops: [], shopItems: [], devices: [], packed: {} }
      const need: (keyof Data)[] = ['household', 'persons', 'recipes', 'entries', 'extras', 'checks']
      const stale = new Set<string>([...need, 'events', 'tasks', 'shops', 'shopItems', 'devices', 'packed'])
      const set = (change: Partial<Data>, meta: SnapshotMetadata) => {
        Object.assign(parts, change)
        for (const k of Object.keys(change)) {
          if (meta.fromCache) stale.add(k)
          else stale.delete(k)
        }
        if (need.every((k) => parts[k])) onData({ ...(parts as Data) }, stale.size === 0)
      }
      const live = { includeMetadataChanges: true }
      const list = (name: CollectionName, q: Query = col(name)) =>
        onSnapshot(q, live, (s) => set({ [name]: s.docs.map((d) => ({ ...d.data(), id: d.id })) }, s.metadata), onError)
      const since = addDays(today(), -HISTORY_DAYS)
      const stops = [
        onSnapshot(root, live, (s) => s.exists() && set({ household: { ...s.data(), id: s.id } as Household }, s.metadata), onError),
        list('persons'),
        list('recipes'),
        list('entries', query(col('entries'), where('date', '>=', since))),
        list('extras'),
        onSnapshot(query(col('checks'), where('monday', '>=', since)), live, (s) => {
          set({ checks: Object.fromEntries(s.docs.map((d) => [d.id, (d.data().items ?? {}) as WeekChecks])) }, s.metadata)
        }, onError),
        list('events'),
        list('tasks'),
        list('shops'),
        list('shopItems'),
        list('devices'),
        onSnapshot(query(col('packed'), where('date', '>=', addDays(today(), -PACKED_DAYS))), live, (s) => {
          set({ packed: Object.fromEntries(s.docs.map((d) => [d.id, d.data().items ?? {}])) }, s.metadata)
        }, onError),
      ]
      return () => stops.forEach((stop) => stop())
    },
    save(name, ...items) {
      // Firestore allows 500 writes per batch.
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db)
        for (const { id, ...rest } of items.slice(i, i + 400)) batch.set(doc(col(name), id), rest)
        run(batch.commit())
      }
    },
    remove(name, ...ids) {
      const batch = writeBatch(db)
      for (const id of ids) {
        batch.delete(doc(col(name), id))
        if (name === 'recipes') batch.delete(doc(col('photos'), id))
      }
      run(batch.commit())
    },
    updateHousehold(change) {
      run(updateDoc(root, change))
    },
    setCheck(monday, key, amounts) {
      const ref = doc(col('checks'), monday)
      // Replace the whole entry of one ingredient without touching the others.
      run(setDoc(ref, { monday, items: { [key]: amounts ?? deleteField() } }, { mergeFields: ['monday', new FieldPath('items', key)] }))
    },
    setPacked(date, key, packed) {
      run(setDoc(doc(col('packed'), date), { date, items: { [key]: packed || deleteField() } }, { mergeFields: ['date', new FieldPath('items', key)] }))
    },
    async getPhoto(id) {
      const s = await getDoc(doc(col('photos'), id))
      return s.exists() ? (s.data().dataUrl as string) : null
    },
    setPhoto(id, dataUrl) {
      const ref = doc(col('photos'), id)
      run(dataUrl ? setDoc(ref, { dataUrl }) : deleteDoc(ref))
    },
  }
}
