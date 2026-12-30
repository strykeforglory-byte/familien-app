import { createContext, useContext, type ReactNode } from 'react'
import type { Store } from './store/types'
import type { Data } from './types'

export interface AppContext {
  data: Data
  store: Store
  /** False while the data may be older than what the others see. */
  synced: boolean
  /** Today. */
  day: string
  /** Now, as HH:MM. */
  time: string
  /** Monday of the week shown in the plan and on the shopping list. */
  monday: string
  setMonday: (monday: string) => void
  notify: (message: string) => void
  /** Account section of the "Familie" page; differs between demo and cloud. */
  account: ReactNode
}

export const Context = createContext<AppContext | null>(null)

export function useApp(): AppContext {
  const ctx = useContext(Context)
  if (!ctx) throw new Error('App context missing')
  return ctx
}
