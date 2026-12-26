import type { Data } from '../types'
import type { Store } from './types'

/** Keeps everything in memory. Used for the demo build. */
export function memoryStore(initial: Data): Store {
  let data = initial
  const photos = new Map<string, string>()
  const listeners = new Set<(d: Data) => void>()
  const set = (change: Partial<Data>) => {
    data = { ...data, ...change }
    listeners.forEach((l) => l(data))
  }
  return {
    subscribe(onData) {
      listeners.add(onData)
      onData(data)
      return () => listeners.delete(onData)
    },
    save(name, ...items) {
      const byId = new Map((data[name] as { id: string }[]).map((x) => [x.id, x]))
      for (const item of items) byId.set(item.id, item)
      set({ [name]: [...byId.values()] })
    },
    remove(name, ...ids) {
      set({ [name]: (data[name] as { id: string }[]).filter((x) => !ids.includes(x.id)) })
    },
    updateHousehold(change) {
      set({ household: { ...data.household, ...change } })
    },
    setCheck(monday, key, amounts) {
      const week = { ...data.checks[monday] }
      if (amounts) week[key] = amounts
      else delete week[key]
      set({ checks: { ...data.checks, [monday]: week } })
    },
    getPhoto: async (id) => photos.get(id) ?? null,
    setPhoto(id, url) {
      if (url) photos.set(id, url)
      else photos.delete(id)
    },
  }
}
