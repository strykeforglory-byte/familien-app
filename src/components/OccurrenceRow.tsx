import { useApp } from '../context'
import { namesOf, NOT_NEEDED, OPEN, rideOf, timeText, type Occurrence } from '../logic/calendar'
import { Stripes } from './Person'

/** One event on one day. */
export function OccurrenceRow({ occurrence: o, onOpen }: { occurrence: Occurrence; onOpen: (o: Occurrence) => void }) {
  const { data } = useApp()
  const rides = ([['bring', 'Bringt'], ['fetch', 'Holt']] as const)
    .map(([key, label]) => ({ key, label, who: rideOf(o[key], data.persons) }))
    .filter((r) => r.who !== NOT_NEEDED)
  const about = [namesOf(o.event.persons, data.persons).join(', '), o.event.place].filter(Boolean).join(' · ')
  return (
    <button className={o.off ? 'event off' : 'event'} onClick={() => onOpen(o)}>
      <Stripes ids={o.event.persons} />
      <span className="event-text">
        <span className="time">{o.off ? 'Fällt aus' : timeText(o)}</span>
        <strong>{o.event.title}</strong>
        {about && <small>{about}</small>}
        {!o.off && rides.length > 0 && (
          <span className="rides">
            {rides.map((r) => r.who === OPEN
              ? <mark key={r.key}>{r.label}: noch offen</mark>
              : <small key={r.key}>{r.label}: {namesOf([r.who], data.persons)}</small>)}
          </span>
        )}
      </span>
    </button>
  )
}
