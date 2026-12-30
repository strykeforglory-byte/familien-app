import { useState } from 'react'
import { useEventSheets } from '../components/EventSheets'
import { Icon } from '../components/Icon'
import { OccurrenceRow } from '../components/OccurrenceRow'
import { PersonChips } from '../components/Person'
import { useApp } from '../context'
import { colorOf, dayWithCancelled, OPEN, rideOf, type Occurrence } from '../logic/calendar'
import { addDays, addMonths, formatDay, fromIso, longDay, mondayOf, MONTHS, weekday, WEEKDAYS, weekDays, weekLabel } from '../logic/dates'
import { dayName, publicHoliday, schoolBreak } from '../logic/holidays'

type View = 'day' | 'week' | 'month'
const VIEWS: [View, string][] = [['day', 'Tag'], ['week', 'Woche'], ['month', 'Monat']]

export default function Calendar() {
  const { data, day: now } = useApp()
  const [view, setView] = useState<View>('week')
  const [date, setDate] = useState(now)
  const [filter, setFilter] = useState<string[]>([])
  const { sheets, addOn, show } = useEventSheets()

  // Events without a person concern everyone.
  const on = (d: string) => dayWithCancelled(data.events, d).filter((o) => !filter.length || !o.event.persons.length || o.event.persons.some((id) => filter.includes(id)))
  const step = (n: number) => setDate(view === 'month' ? addMonths(date, n) : addDays(date, view === 'week' ? 7 * n : n))
  const label = view === 'day' ? longDay(date) : view === 'week' ? weekLabel(mondayOf(date)) : `${MONTHS[fromIso(date).getMonth()]} ${date.slice(0, 4)}`
  const openDay = (d: string) => { setDate(d); setView('day') }

  return (
    <>
      <header className="band">
        <h1>Kalender</h1>
        <button className="accent" onClick={() => addOn(view === 'day' || date > now ? date : now)}><Icon name="plus" />Termin</button>
        <div className="weeknav">
          <button className="round" onClick={() => step(-1)} aria-label="Zurück"><Icon name="prev" /></button>
          <button className="weeklabel" onClick={() => setDate(now)} title="Zu heute"><strong>{label}</strong></button>
          <button className="round" onClick={() => step(1)} aria-label="Weiter"><Icon name="next" /></button>
        </div>
      </header>
      <div className="page">
        <div className="switch" role="group" aria-label="Ansicht">
          {VIEWS.map(([v, name]) => <button key={v} aria-pressed={v === view} onClick={() => setView(v)}>{name}</button>)}
        </div>
        {data.persons.length > 1 && (
          <div className="chips scroll" role="group" aria-label="Nur anzeigen">
            <PersonChips selected={filter} onToggle={(id) => setFilter(filter.includes(id) ? filter.filter((x) => x !== id) : [...filter, id])} />
          </div>
        )}
        {view === 'day' && (
          <>
            {dayName(date) && <p className="special">{dayName(date)}</p>}
            <Events list={on(date)} onOpen={show} empty="Nichts eingetragen." />
          </>
        )}
        {view === 'week' && (
          <ol className="days">
            {weekDays(mondayOf(date)).map((d) => (
              <li key={d} className={d === now ? 'day now' : d < now ? 'day past' : 'day'}>
                <h2><button className="day-title" onClick={() => openDay(d)}>{WEEKDAYS[weekday(d)]}</button><span>{[dayName(d), d === now ? 'heute' : formatDay(d)].filter(Boolean).join(' · ')}</span></h2>
                <Events list={on(d)} onOpen={show} />
              </li>
            ))}
          </ol>
        )}
        {view === 'month' && <Month date={date} on={on} onDay={openDay} />}
      </div>
      {sheets}
    </>
  )
}

function Events({ list, onOpen, empty }: { list: Occurrence[]; onOpen: (o: Occurrence) => void; empty?: string }) {
  if (!list.length) return empty ? <p className="muted">{empty}</p> : null
  return <ul className="events">{list.map((o) => <li key={o.event.id}><OccurrenceRow occurrence={o} onOpen={onOpen} /></li>)}</ul>
}

function Month({ date, on, onDay }: { date: string; on: (d: string) => Occurrence[]; onDay: (d: string) => void }) {
  const { data, day: now } = useApp()
  const first = `${date.slice(0, 7)}-01`
  const last = addDays(addMonths(first, 1), -1)
  const days: string[] = []
  for (let d = mondayOf(first); d <= addDays(mondayOf(last), 6); d = addDays(d, 1)) days.push(d)
  return (
    <>
      <div className="month">
        {WEEKDAYS.map((w) => <span key={w} className="month-head" aria-label={w}>{w.slice(0, 2)}</span>)}
        {days.map((d) => {
          const list = on(d).filter((o) => !o.off)
          const open = list.some((o) => rideOf(o.bring, data.persons) === OPEN || rideOf(o.fetch, data.persons) === OPEN)
          const kind = publicHoliday(d) ? 'holiday' : schoolBreak(d) ? 'break' : ''
          const text = [longDay(d), dayName(d), ...list.map((o) => o.event.title), open && 'Fahrt offen'].filter(Boolean).join(', ')
          return (
            <button key={d} className={['cell', kind, d === now && 'today', d.slice(0, 7) !== date.slice(0, 7) && 'outside'].filter(Boolean).join(' ')} aria-label={text} onClick={() => onDay(d)}>
              <b>{Number(d.slice(8))}</b>
              {list.slice(0, 3).map((o) => {
                const person = data.persons.find((p) => o.event.persons.includes(p.id))
                return <span key={o.event.id} style={{ borderColor: person ? colorOf(person, data.persons) : 'var(--muted)' }}>{o.event.title}</span>
              })}
              {list.length > 3 && <em>+{list.length - 3}</em>}
              {open && <i />}
            </button>
          )
        })}
      </div>
      <p className="muted legend"><span className="cell holiday" /> Feiertag <span className="cell break" /> Schulfrei <span className="cell"><i /></span> Fahrt noch offen</p>
    </>
  )
}
