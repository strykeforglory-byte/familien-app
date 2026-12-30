import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useEventSheets } from '../components/EventSheets'
import { Icon } from '../components/Icon'
import { OccurrenceRow } from '../components/OccurrenceRow'
import { TaskForm, TaskList } from '../components/TaskList'
import { Tick } from '../components/Tick'
import { useApp } from '../context'
import { namesOf, occurrencesOn, sortTasks } from '../logic/calendar'
import { addDays, longDay, mondayOf } from '../logic/dates'
import { dayName } from '../logic/holidays'
import { shoppingList } from '../logic/shopping'
import { MEAL_LABEL, MEALS } from '../types'

/** Tasks further ahead than this only show on the page with all tasks. */
const TASK_DAYS = 7

export default function Home() {
  const { data, day } = useApp()
  const { sheets, addOn, show } = useEventSheets()
  const [adding, setAdding] = useState(false)
  const tomorrow = addDays(day, 1)
  const special = dayName(day)

  const openTasks = sortTasks(data.tasks.filter((t) => !t.done))
  const tasks = openTasks.filter((t) => !t.due || t.due <= addDays(day, TASK_DAYS))
  const entries = data.entries.filter((e) => e.date === day)

  const monday = mondayOf(day)
  const week = data.entries.filter((e) => e.date >= monday && e.date <= addDays(monday, 6))
  const toBuy = shoppingList(week, data.recipes, data.persons, data.checks[monday] ?? {}, data.household.staples, day).filter((i) => !i.done && !i.staple).length
    + data.extras.filter((x) => !x.done).length

  return (
    <>
      <header className="band">
        <h1>{longDay(day)}</h1>
        <button className="accent" onClick={() => addOn(day)}><Icon name="plus" />Termin</button>
        {special && <p>{special}</p>}
      </header>
      <div className="page home">
        {!data.persons.length && <p className="hint">Lege zuerst fest, <Link to="/familie">wer zur Familie gehört</Link>.</p>}
        <Packing date={day} title="Heute mitnehmen" />
        <Agenda date={day} title="Termine" empty="Heute steht nichts im Kalender." onOpen={show} />
        <Packing date={tomorrow} title="Für morgen einpacken" />
        <Agenda date={tomorrow} title="Morgen" onOpen={show} />

        <section>
          <header><h2>Aufgaben</h2><button className="soft" onClick={() => setAdding(true)}><Icon name="plus" />Aufgabe</button></header>
          {tasks.length > 0 ? <TaskList tasks={tasks} /> : <p className="muted">Nichts offen.</p>}
          <Link to="/aufgaben">Alle Aufgaben{openTasks.length > tasks.length && ` (${openTasks.length - tasks.length} spätere)`}</Link>
        </section>

        <section>
          <h2>Essen heute</h2>
          {entries.length > 0 ? (
            <ul className="meals">
              {MEALS.filter((m) => entries.some((e) => e.meal === m)).map((m) => (
                <li key={m}><span className="muted">{MEAL_LABEL[m]}</span><strong>{entries.filter((e) => e.meal === m).map((e) => data.recipes.find((r) => r.id === e.recipeId)?.name ?? e.title).join(', ')}</strong></li>
              ))}
            </ul>
          ) : <p className="muted">Noch nichts geplant.</p>}
          <div className="actions">
            <Link className="button plain" to="/essen">Wochenplan</Link>
            <Link className="button plain" to="/einkauf">{toBuy ? `Einkaufsliste (${toBuy})` : 'Einkaufsliste'}</Link>
          </div>
        </section>
      </div>
      {sheets}
      {adding && <TaskForm onClose={() => setAdding(false)} />}
    </>
  )
}

function Packing({ date, title }: { date: string; title: string }) {
  const { data, store, day, time } = useApp()
  // Once it has started, reminding is of no use.
  const things = occurrencesOn(data.events, date).filter((o) => date > day || !o.start || o.start > time).flatMap((o) => o.pack.map((p) => ({ ...p, about: [...namesOf(o.event.persons, data.persons), o.event.title].join(' · ') })))
  const packed = data.packed[date] ?? {}
  if (!things.length) return null
  const done = things.every((t) => packed[t.key])
  return (
    <section className={done ? 'packing done' : 'packing'}>
      <h2>{done ? `${title}: alles fertig` : title}</h2>
      <ul className="shopping">
        {things.map((t) => <li key={t.key}><Tick name={t.what} note={t.about} done={!!packed[t.key]} onToggle={() => store.setPacked(date, t.key, !packed[t.key])} /></li>)}
      </ul>
    </section>
  )
}

function Agenda({ date, title, empty, onOpen }: { date: string; title: string; empty?: string; onOpen: Parameters<typeof OccurrenceRow>[0]['onOpen'] }) {
  const { data } = useApp()
  const list = occurrencesOn(data.events, date)
  if (!list.length && !empty) return null
  return (
    <section>
      <h2>{title}</h2>
      {list.length ? <ul className="events">{list.map((o) => <li key={o.event.id}><OccurrenceRow occurrence={o} onOpen={onOpen} /></li>)}</ul> : <p className="muted">{empty}</p>}
    </section>
  )
}
