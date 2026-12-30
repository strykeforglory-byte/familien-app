import { useApp } from '../context'
import { NOT_NEEDED, OPEN, rideOf } from '../logic/calendar'

export function RideSelect({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { data } = useApp()
  return (
    <label>{label}
      <select value={rideOf(value, data.persons)} onChange={(e) => onChange(e.target.value)}>
        <option value={NOT_NEEDED}>Nicht nötig</option>
        <option value={OPEN}>Noch offen</option>
        {data.persons.filter((p) => p.kind === 'adult' || p.id === value).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  )
}
