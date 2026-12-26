import { useApp } from '../context'
import { addDays, mondayOf, today, weekLabel } from '../logic/dates'
import { Icon } from './Icon'

export function WeekNav({ title }: { title: string }) {
  const { monday, setMonday } = useApp()
  const current = mondayOf(today())
  const offset = monday === current ? 'Diese Woche' : monday === addDays(current, 7) ? 'Nächste Woche' : monday === addDays(current, -7) ? 'Letzte Woche' : 'Woche'
  return (
    <header className="band">
      <h1>{title}</h1>
      <div className="weeknav">
        <button className="round" onClick={() => setMonday(addDays(monday, -7))} aria-label="Vorige Woche"><Icon name="prev" /></button>
        <button className="weeklabel" onClick={() => setMonday(current)} title="Zu dieser Woche">
          <strong>{offset}</strong>
          <span>{weekLabel(monday)}</span>
        </button>
        <button className="round" onClick={() => setMonday(addDays(monday, 7))} aria-label="Nächste Woche"><Icon name="next" /></button>
      </div>
    </header>
  )
}
