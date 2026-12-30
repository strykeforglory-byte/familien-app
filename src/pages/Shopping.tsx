import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { WeekNav } from '../components/WeekNav'
import { useApp } from '../context'
import { addDays, today } from '../logic/dates'
import { formatAmount, PIECE } from '../logic/ingredients'
import { shoppingList, SOME, type ShoppingItem } from '../logic/shopping'
import type { Amounts } from '../types'

/** Shop-friendly amounts: whole pieces and round weights. */
function roundUp(n: number, unit: string): number {
  if (unit === PIECE) return Math.ceil(n - 0.01)
  if (unit !== 'g' && unit !== 'ml') return n
  const step = n >= 1000 ? 50 : n >= 100 ? 10 : 5
  return Math.ceil(n / step - 0.2) * step
}

const amountText = (amounts: Amounts) =>
  Object.entries(amounts)
    .filter(([unit]) => unit !== SOME)
    .map(([unit, n]) => formatAmount(roundUp(n, unit), unit === PIECE ? '' : unit))
    .join(' + ')

export default function Shopping() {
  const { data, store, monday } = useApp()
  const [text, setText] = useState('')
  const now = today()
  const from = now > monday ? now : monday
  const week = data.entries.filter((e) => e.date >= monday && e.date <= addDays(monday, 6))
  const items = shoppingList(week, data.recipes, data.persons, data.checks[monday] ?? {}, data.household.staples, from)
  const extras = [...data.extras].sort((a, b) => a.createdAt - b.createdAt)
  const open = items.filter((i) => !i.done && !i.staple)
  const staples = items.filter((i) => !i.done && i.staple)
  const done = items.filter((i) => i.done)
  const doneExtras = extras.filter((x) => x.done)

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    store.save('extras', { id: crypto.randomUUID(), text: text.trim(), done: false, createdAt: Date.now() })
    setText('')
  }
  const toggle = (i: ShoppingItem) => store.setCheck(monday, i.key, i.done ? null : i.need)
  const row = (i: ShoppingItem) => (
    <Row key={i.key} done={i.done} onToggle={() => toggle(i)} name={i.name} amount={`${i.more ? 'noch ' : ''}${amountText(i.amounts)}`} note={i.dishes.join(', ')} />
  )
  const extraRow = (x: (typeof extras)[number]) => <Row key={x.id} done={x.done} onToggle={() => store.save('extras', { ...x, done: !x.done })} name={x.text} />

  return (
    <>
      <WeekNav title="Einkaufsliste" />
      <div className="page">
        <form className="add" onSubmit={add}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Noch etwas, z. B. Klopapier" aria-label="Eigener Eintrag" enterKeyHint="done" />
          <button className="primary" aria-label="Hinzufügen"><Icon name="plus" /></button>
        </form>
        {!items.length && !extras.length && (
          <p className="hint">Für diese Woche ist noch nichts zu kaufen. Sobald im <Link to="/essen">Wochenplan</Link> Rezepte stehen, erscheinen hier die Zutaten.</p>
        )}
        <ul className="shopping">
          {extras.filter((x) => !x.done).map(extraRow)}
          {open.map(row)}
        </ul>
        {staples.length > 0 && (
          <section>
            <h2>Habt ihr das noch?</h2>
            <ul className="shopping">{staples.map(row)}</ul>
          </section>
        )}
        {(done.length > 0 || doneExtras.length > 0) && (
          <section>
            <h2>Im Wagen</h2>
            <ul className="shopping">{doneExtras.map(extraRow)}{done.map(row)}</ul>
            {doneExtras.length > 0 && <button className="plain" onClick={() => store.remove('extras', ...doneExtras.map((x) => x.id))}>Erledigte eigene Einträge entfernen</button>}
          </section>
        )}
      </div>
    </>
  )
}

function Row({ name, amount, note, done, onToggle }: { name: string; amount?: string; note?: string; done: boolean; onToggle: () => void }) {
  return (
    <li>
      <button role="checkbox" aria-checked={done} onClick={onToggle}>
        <span className="tick">{done && <Icon name="check" />}</span>
        <span className="what"><strong>{name}</strong>{note && <small>{note}</small>}</span>
        <span className="amount">{amount}</span>
      </button>
    </li>
  )
}
