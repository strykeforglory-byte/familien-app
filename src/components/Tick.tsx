import { Icon } from './Icon'

/** A line that can be ticked off. */
export function Tick({ name, note, done, onToggle }: { name: string; note?: string; done: boolean; onToggle: () => void }) {
  return (
    <button role="checkbox" aria-checked={done} onClick={onToggle}>
      <span className="tick">{done && <Icon name="check" />}</span>
      <span className="what"><strong>{name}</strong>{note && <small>{note}</small>}</span>
    </button>
  )
}
