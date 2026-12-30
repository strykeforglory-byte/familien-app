import type { Data } from '../types'
import { namesOf, occurrencesOn, OPEN, rideOf } from './calendar'
import { addDays, fromIso, toIso } from './dates'

/** How far ahead reminders are handed to the service. Every visit to the app extends this. */
export const REMINDER_DAYS = 28
export const DEFAULT_TIMES = { evening: '19:00', morning: '06:30' }

export interface Reminder {
  /** Milliseconds since 1970. */
  at: number
  title: string
  body: string
  /** A newer notification with the same tag replaces the older one. */
  tag: string
}

type Source = Pick<Data, 'events' | 'tasks' | 'persons' | 'packed'>

/** What still needs attention for one day; null if there is nothing. */
export function dayText(data: Source, date: string): { pack: boolean; lines: string[] } | null {
  const occurrences = occurrencesOn(data.events, date)
  const packed = data.packed[date] ?? {}
  const things = new Map<string, string[]>()
  for (const o of occurrences) {
    const open = o.pack.filter((p) => !packed[p.key]).map((p) => p.what)
    if (!open.length) continue
    const who = namesOf(o.event.persons, data.persons).join(' und ') || o.event.title
    things.set(who, [...(things.get(who) ?? []), ...open])
  }
  const lines = [...things].map(([who, list]) => `${who}: ${[...new Set(list)].join(', ')}`)
  const rides = occurrences.flatMap((o) => [
    ...(rideOf(o.bring, data.persons) === OPEN ? [`${o.event.title} (bringen)`] : []),
    ...(rideOf(o.fetch, data.persons) === OPEN ? [`${o.event.title} (abholen)`] : []),
  ])
  if (rides.length) lines.push(`Noch offen: ${rides.join(', ')}`)
  const due = data.tasks.filter((t) => !t.done && t.due === date).map((t) => t.title)
  if (due.length) lines.push(`Zu erledigen: ${due.join(', ')}`)
  return lines.length ? { pack: things.size > 0, lines } : null
}

function at(date: string, time: string): number {
  const d = fromIso(date)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h, m)
  return d.getTime()
}

/** All reminders for one phone, on the evening before and on the morning of the day. An empty time turns one off. */
export function remindersFor(data: Source, times: { evening: string; morning: string }, now: Date): Reminder[] {
  const list: Reminder[] = []
  for (let i = 0; i <= REMINDER_DAYS; i++) {
    const date = addDays(toIso(now), i)
    const text = dayText(data, date)
    if (!text) continue
    const body = text.lines.join('\n').slice(0, 900)
    if (times.evening) list.push({ at: at(addDays(date, -1), times.evening), title: text.pack ? 'Für morgen einpacken' : 'Für morgen', body, tag: date })
    if (times.morning) list.push({ at: at(date, times.morning), title: text.pack ? 'Heute mitnehmen' : 'Für heute', body, tag: date })
  }
  return list.filter((r) => r.at > now.getTime()).sort((a, b) => a.at - b.at)
}
