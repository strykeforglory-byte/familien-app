import { useState, type FormEvent } from 'react'
import { useApp } from '../context'
import { changeDay, dayWithCancelled, extrasOf, hasDays, isWeekly, namesOf, timeText, type Occurrence } from '../logic/calendar'
import { longDay } from '../logic/dates'
import type { CalendarEvent, DayChange } from '../types'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'
import { RideSelect } from './RideSelect'
import { Sheet } from './Sheet'
import { Tick } from './Tick'

/** An event on one day: tick what is packed, settle who drives, change only this day. */
export function OccurrenceSheet({ eventId, date, onEdit, onClose }: { eventId: string; date: string; onEdit: (e: CalendarEvent) => void; onClose: () => void }) {
  const { data, store } = useApp()
  const [thing, setThing] = useState('')
  const o: Occurrence | undefined = dayWithCancelled(data.events.filter((e) => e.id === eventId), date)[0]
  if (!o) return null
  const { event } = o
  const repeats = hasDays(event)
  const packed = data.packed[date] ?? {}
  const change = (c: DayChange) => store.save('events', changeDay(o, c))

  const add = (e: FormEvent) => {
    e.preventDefault()
    const what = thing.trim()
    if (what && !o.pack.some((p) => p.what === what)) change({ pack: [...extrasOf(o), what] })
    setThing('')
  }

  return (
    <Sheet title={event.title} onClose={onClose}>
      <div>
        <p><strong>{longDay(date)}</strong>, {timeText(o)}</p>
        <p className="muted">{[namesOf(event.persons, data.persons).join(', '), event.place].filter(Boolean).join(' · ')}</p>
        {event.note && <p className="note">{event.note}</p>}
      </div>
      {o.off ? (
        <>
          <p className="hint">Dieser Termin fällt an diesem Tag aus.</p>
          <button className="soft wide" onClick={() => change({ off: false })}>Findet doch statt</button>
        </>
      ) : (
        <>
          <h4>Einpacken</h4>
          <ul className="shopping">
            {o.pack.map((p) => (
              <li key={p.key} className="with-action">
                <Tick name={p.what} note={p.extra ? 'nur an diesem Tag' : undefined} done={!!packed[p.key]} onToggle={() => store.setPacked(date, p.key, !packed[p.key])} />
                {(p.extra || !repeats) && <button className="round quiet" aria-label={`${p.what} entfernen`} onClick={() => change({ pack: extrasOf(o).filter((x) => x !== p.what) })}><Icon name="close" /></button>}
              </li>
            ))}
          </ul>
          <form className="add" onSubmit={add}>
            <input value={thing} onChange={(e) => setThing(e.target.value)} placeholder={repeats ? 'Nur diesmal mitnehmen' : 'Mitnehmen'} aria-label={repeats ? 'Nur diesmal mitnehmen' : 'Mitnehmen'} enterKeyHint="done" />
            <button className="soft" aria-label="Hinzufügen"><Icon name="plus" /></button>
          </form>
          <h4>{repeats ? 'Wer fährt an diesem Tag?' : 'Wer fährt?'}</h4>
          <div className="pair">
            <RideSelect label="Bringt" value={o.bring} onChange={(bring) => change({ bring })} />
            <RideSelect label="Holt ab" value={o.fetch} onChange={(fetch) => change({ fetch })} />
          </div>
          {isWeekly(event) && event.start && (
            <>
              <h4>Uhrzeit nur an diesem Tag</h4>
              <div className="pair">
                <label>Von<input type="time" value={o.start ?? ''} onChange={(e) => e.target.value && change({ start: e.target.value })} /></label>
                <label>Bis<input type="time" value={o.end ?? ''} onChange={(e) => e.target.value && change({ end: e.target.value })} /></label>
              </div>
            </>
          )}
        </>
      )}
      <div className="actions end">
        {repeats
          ? !o.off && <ConfirmButton label="Fällt an diesem Tag aus" question="Nur an diesem Tag absagen?" onConfirm={() => { change({ off: true }); onClose() }} />
          : <ConfirmButton label="Löschen" question="Termin löschen?" onConfirm={() => { store.remove('events', event.id); onClose() }} />}
        <button className="plain" onClick={() => onEdit(event)}>{isWeekly(event) ? 'Alle bearbeiten' : 'Bearbeiten'}</button>
      </div>
    </Sheet>
  )
}
