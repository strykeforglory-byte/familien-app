import type { CalendarEvent, DayChange, Person, Task } from '../types'
import { weekday } from './dates'
import { publicHoliday, schoolBreak } from './holidays'

/** Values for "bring" and "fetch" besides a person id. */
export const NOT_NEEDED = ''
export const OPEN = '?'

export interface PackThing {
  /** Identifies the tick for this thing on one day. */
  key: string
  what: string
  /** Only for this one day. */
  extra: boolean
}

/** An event on one particular day, with that day's changes applied. */
export interface Occurrence {
  event: CalendarEvent
  date: string
  start?: string
  end?: string
  bring: string
  fetch: string
  pack: PackThing[]
  /** Called off for this day only. */
  off: boolean
}

export const isWeekly = (e: CalendarEvent) => !!e.weekdays?.length
/** Events that take place on several days keep changes per day; others are changed directly. */
export const hasDays = (e: CalendarEvent) => isWeekly(e) || (!!e.endDate && e.endDate > e.date)

function takesPlace(e: CalendarEvent, date: string): boolean {
  if (date < e.date) return false
  if (!isWeekly(e)) return date <= (e.endDate || e.date)
  if (!e.weekdays!.includes(weekday(date)) || (e.until && date > e.until)) return false
  if (e.pause && publicHoliday(date)) return false
  return !(e.pause === 'school' && schoolBreak(date))
}

function occurrence(event: CalendarEvent, date: string): Occurrence {
  const change: DayChange = event.days?.[date] ?? {}
  const regular = event.pack.filter((p) => !p.weekdays?.length || !isWeekly(event) || p.weekdays.includes(weekday(date)))
  const names = new Set(regular.map((p) => p.what))
  return {
    event, date,
    start: change.start ?? event.start,
    end: change.end ?? event.end,
    bring: change.bring ?? event.bring ?? NOT_NEEDED,
    fetch: change.fetch ?? event.fetch ?? NOT_NEEDED,
    pack: [
      ...[...names].map((what) => ({ key: `${event.id}|${what}`, what, extra: false })),
      ...(change.pack ?? []).filter((what) => !names.has(what)).map((what) => ({ key: `${event.id}|${what}`, what, extra: true })),
    ],
    off: !!change.off,
  }
}

/** Everything on one day, whole-day events first. Includes occurrences that were called off. */
export function dayWithCancelled(events: CalendarEvent[], date: string): Occurrence[] {
  return events
    .filter((e) => takesPlace(e, date))
    .map((e) => occurrence(e, date))
    .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? '') || a.event.title.localeCompare(b.event.title, 'de'))
}

export const occurrencesOn = (events: CalendarEvent[], date: string) => dayWithCancelled(events, date).filter((o) => !o.off)

/** The event with a change for one day. */
export function changeDay(o: Occurrence, change: DayChange): CalendarEvent {
  const { event, date } = o
  if (hasDays(event)) return { ...event, days: { ...event.days, [date]: { ...event.days?.[date], ...change } } }
  const { off, pack, ...rest } = change
  return { ...event, ...rest, ...(pack && { pack: pack.map((what) => ({ what })) }), ...(off !== undefined && { days: { [date]: { off } } }) }
}

/** Things added for this day only; for a single event these are all of its things. */
export const extrasOf = (o: Occurrence) => (hasDays(o.event) ? (o.event.days?.[o.date]?.pack ?? []) : o.event.pack.map((p) => p.what))

/** A person who no longer exists cannot drive, so the ride is open again. */
export const rideOf = (value: string, persons: Person[]) => (value === NOT_NEEDED || persons.some((p) => p.id === value) ? value : OPEN)

export const timeText = ({ start, end }: { start?: string; end?: string }) =>
  !start ? 'Ganztägig' : end ? `${clock(start)} bis ${clock(end)}` : clock(start)
export const clock = (time: string) => time.replace(/^0/, '')

export const namesOf = (ids: string[], persons: Person[]) => persons.filter((p) => ids.includes(p.id)).map((p) => p.name)

export const taskPersons = (t: Task) => t.persons ?? (t.person ? [t.person] : [])

/** Overdue first, then by date, tasks without a date last. */
export const sortTasks = (tasks: Task[]) =>
  [...tasks].sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.createdAt - b.createdAt)

export const PALETTE = ['#2f7fd1', '#d6453a', '#8a4fc7', '#c97a00', '#17907e', '#cf3f8a', '#6b7a1f', '#8a6444']
export const colorOf = (person: Person, persons: Person[]) => person.color ?? PALETTE[Math.max(0, persons.indexOf(person)) % PALETTE.length]
