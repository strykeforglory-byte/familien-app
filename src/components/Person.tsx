import type { CSSProperties } from 'react'
import { useApp } from '../context'
import { colorOf } from '../logic/calendar'

/** Buttons to pick one or more people. */
export function PersonChips({ selected, onToggle }: { selected: string[]; onToggle: (id: string) => void }) {
  const { data } = useApp()
  return data.persons.map((p) => (
    <button key={p.id} type="button" className="chip person" style={{ '--person': colorOf(p, data.persons) } as CSSProperties} aria-pressed={selected.includes(p.id)} onClick={() => onToggle(p.id)}>{p.name}</button>
  ))
}

/** One stripe per person, so it is clear at a glance who an event is for. */
export function Stripes({ ids }: { ids: string[] }) {
  const { data } = useApp()
  const persons = data.persons.filter((p) => ids.includes(p.id))
  return (
    <span className="stripes" aria-hidden="true">
      {persons.length ? persons.map((p) => <i key={p.id} style={{ background: colorOf(p, data.persons) }} />) : <i />}
    </span>
  )
}
