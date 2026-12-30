import { useMemo } from 'react'
import App from '../App'
import { importFile } from '../backup'
import { SEED_RECIPES } from '../seed'
import { memoryStore } from '../store/memoryStore'
import { OPEN } from '../logic/calendar'
import { addDays, today, weekday } from '../logic/dates'
import { DEFAULT_SLOTS, DEFAULT_STAPLES, type CalendarEvent, type Task } from '../types'

const EXAMPLE = JSON.stringify({
  app: 'familien-app',
  version: 1,
  persons: [
    { id: 'demo-1', name: 'Alex', kind: 'adult' },
    { id: 'demo-2', name: 'Kim', kind: 'adult' },
    { id: 'demo-3', name: 'Mia', kind: 'child', likes: ['Pizza', 'Kartoffeln', 'Mais', 'Suppe'], avoids: ['Fisch'], except: ['Fischstäbchen'] },
  ],
})

const everyDay = [0, 1, 2, 3, 4]
const demoEvents = (): CalendarEvent[] => [
  { id: 'd1', title: 'Schule', persons: ['demo-3'], date: '2026-09-14', weekdays: everyDay, start: '08:00', end: '12:30', pause: 'school', pack: [{ what: 'Jause' }, { what: 'Turnsachen', weekdays: [1, 3] }] },
  { id: 'd2', title: 'Schwimmen', persons: ['demo-3'], date: '2026-09-14', weekdays: [weekday(addDays(today(), 1))], start: '16:00', end: '17:00', place: 'Hallenbad', bring: 'demo-1', fetch: OPEN, pack: [{ what: 'Badetuch' }, { what: 'Schwimmbrille' }] },
  { id: 'd3', title: 'Zahnarzt', persons: ['demo-3'], date: today(), start: '14:30', bring: OPEN, pack: [{ what: 'e-card' }] },
  { id: 'd4', title: 'Yoga', persons: ['demo-2'], date: addDays(today(), 2), start: '19:00', end: '20:30', pack: [] },
]
const demoTasks = (): Task[] => [
  { id: 't1', title: 'Geschenk für den Kindergeburtstag', due: addDays(today(), 1), person: 'demo-1', done: false, createdAt: 1 },
  { id: 't2', title: 'Skikurs anmelden', done: false, createdAt: 2 },
]

/** The whole app without login or server. Nothing is stored. */
export default function DemoApp() {
  const store = useMemo(() => {
    const s = memoryStore({
      household: { id: 'demo', name: 'Unsere Familie', members: [], slots: DEFAULT_SLOTS, staples: DEFAULT_STAPLES },
      persons: [], recipes: SEED_RECIPES, entries: [], extras: [], checks: {}, events: demoEvents(), tasks: demoTasks(), devices: [], packed: {},
    })
    importFile(EXAMPLE, s)
    return s
  }, [])
  return (
    <App
      store={store}
      account={<section><h2>Gemeinsam nutzen</h2><p className="muted">In der Vorschau gibt es keine Anmeldung, und beim Neuladen beginnt sie von vorn. In der fertigen App lädst du hier andere mit einem Link ein.</p></section>}
    />
  )
}
