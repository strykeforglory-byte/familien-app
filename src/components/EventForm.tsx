import { useState, type FormEvent } from 'react'
import { useApp } from '../context'
import { NOT_NEEDED } from '../logic/calendar'
import { addDays, weekday, WEEKDAYS } from '../logic/dates'
import type { CalendarEvent, PackItem } from '../types'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'
import { PersonChips } from './Person'
import { RideSelect } from './RideSelect'
import { Sheet } from './Sheet'

const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

export function EventForm({ event, date: initialDate, onClose }: { event?: CalendarEvent; date: string; onClose: () => void }) {
  const { data, store, day } = useApp()
  const [title, setTitle] = useState(event?.title ?? '')
  const [persons, setPersons] = useState(event?.persons ?? [])
  const [weekly, setWeekly] = useState(!!event?.weekdays?.length)
  const [weekdays, setWeekdays] = useState(event?.weekdays?.length ? event.weekdays : [weekday(event?.date ?? initialDate)])
  const [date, setDate] = useState(event?.date ?? initialDate)
  const [endDate, setEndDate] = useState(event?.endDate ?? '')
  const [until, setUntil] = useState(event?.until ?? '')
  const [start, setStart] = useState(event?.start ?? '')
  const [end, setEnd] = useState(event?.end ?? '')
  const [pause, setPause] = useState<'' | 'holidays' | 'school'>(event ? (event.pause ?? '') : 'school')
  const [place, setPlace] = useState(event?.place ?? '')
  const [note, setNote] = useState(event?.note ?? '')
  const [bring, setBring] = useState(event?.bring ?? NOT_NEEDED)
  const [fetch, setFetch] = useState(event?.fetch ?? NOT_NEEDED)
  const [pack, setPack] = useState<PackItem[]>(event?.pack ?? [])
  const [thing, setThing] = useState('')
  const [error, setError] = useState('')

  const withThing = (): PackItem[] => {
    const what = thing.trim()
    return what && !pack.some((p) => p.what === what) ? [...pack, { what }] : pack
  }
  const addThing = () => {
    setPack(withThing())
    setThing('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (weekly && !weekdays.length) return setError('Wähle mindestens einen Wochentag.')
    if (end && !start) return setError('Es fehlt die Uhrzeit, zu der es beginnt.')
    if (end && end < start) return setError('Das Ende liegt vor dem Beginn.')
    if (weekly ? until && until < date : endDate && endDate < date) return setError('Der letzte Tag liegt vor dem ersten.')
    // Changes to days long past are of no use to anyone.
    const days = Object.fromEntries(Object.entries(event?.days ?? {}).filter(([d]) => d >= addDays(day, -60)))
    const lasts = !weekly && endDate > date
    store.save('events', {
      id: event?.id ?? crypto.randomUUID(), title: title.trim(), persons, date,
      start: start || undefined, end: end || undefined, place: place.trim() || undefined, note: note.trim() || undefined,
      bring, fetch, pack: withThing().map((p) => {
        const on = weekly ? p.weekdays?.filter((d) => weekdays.includes(d)) : undefined
        return on?.length ? { what: p.what, weekdays: on } : { what: p.what }
      }),
      ...(weekly ? { weekdays: [...weekdays].sort(), until: until || undefined, pause: pause || undefined } : { endDate: lasts ? endDate : undefined }),
      ...((weekly || lasts) && { days }),
    })
    onClose()
  }

  return (
    <Sheet title={event ? 'Termin bearbeiten' : 'Neuer Termin'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Was?<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Schwimmen" /></label>
        <div className="chips" role="group" aria-label="Für wen?">
          <PersonChips selected={persons} onToggle={(id) => setPersons(flip(persons, id))} />
        </div>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={!weekly} onClick={() => setWeekly(false)}>Einmalig</button>
          <button type="button" className="chip" aria-pressed={weekly} onClick={() => setWeekly(true)}>Jede Woche</button>
        </div>
        {weekly && (
          <div className="weekdays seven" role="group" aria-label="Wochentage">
            {WEEKDAYS.map((name, i) => <button key={name} type="button" className="chip" aria-pressed={weekdays.includes(i)} aria-label={name} onClick={() => setWeekdays(flip(weekdays, i))}>{name.slice(0, 2)}</button>)}
          </div>
        )}
        <div className="pair">
          <label>{weekly ? 'Ab' : 'Tag'}<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
          {weekly
            ? <label>Bis (optional)<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
            : <label>Bis Tag (optional)<input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>}
        </div>
        <div className="pair">
          <label>Von<input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label>Bis<input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        <p className="muted">Ohne Uhrzeit gilt der Termin ganztägig.</p>
        {weekly && (
          <label>Fällt aus
            <select value={pause} onChange={(e) => setPause(e.target.value as typeof pause)}>
              <option value="school">in Schulferien und an Feiertagen</option>
              <option value="holidays">an Feiertagen</option>
              <option value="">nie</option>
            </select>
          </label>
        )}

        <h4>Einpacken</h4>
        {pack.length > 0 && (
          <ul className="pack-edit">
            {pack.map((p) => (
              <li key={p.what}>
                <div><strong>{p.what}</strong><button type="button" className="round quiet" aria-label={`${p.what} entfernen`} onClick={() => setPack(pack.filter((x) => x !== p))}><Icon name="close" /></button></div>
                {weekly && weekdays.length > 1 && (
                  <div className="chips small" role="group" aria-label={`${p.what}: an welchen Tagen?`}>
                    <button type="button" className="chip" aria-pressed={!p.weekdays?.length} onClick={() => setPack(pack.map((x) => (x === p ? { what: p.what } : x)))}>Immer</button>
                    {[...weekdays].sort().map((d) => (
                      <button key={d} type="button" className="chip" aria-pressed={!!p.weekdays?.includes(d)} aria-label={WEEKDAYS[d]} onClick={() => setPack(pack.map((x) => (x === p ? { what: p.what, weekdays: flip(p.weekdays ?? [], d) } : x)))}>{WEEKDAYS[d].slice(0, 2)}</button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="add">
          <input value={thing} onChange={(e) => setThing(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addThing() } }} placeholder="z. B. Turnsachen" aria-label="Etwas zum Einpacken" enterKeyHint="done" />
          <button type="button" className="soft" onClick={addThing} aria-label="Hinzufügen"><Icon name="plus" /></button>
        </div>

        <div className="pair">
          <RideSelect label="Bringt" value={bring} onChange={setBring} />
          <RideSelect label="Holt ab" value={fetch} onChange={setFetch} />
        </div>
        <label>Ort<input value={place} onChange={(e) => setPlace(e.target.value)} /></label>
        <label>Notiz<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {!data.persons.length && <p className="hint">Lege unter „Familie“ die Personen an, damit du Termine zuordnen kannst.</p>}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions end sticky">
          {event && <ConfirmButton label="Löschen" question={weekly ? 'Alle Termine löschen?' : 'Termin löschen?'} onConfirm={() => { store.remove('events', event.id); onClose() }} />}
          <button className="primary">Speichern</button>
        </div>
      </form>
    </Sheet>
  )
}
