import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmButton } from '../components/ConfirmButton'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { WeekNav } from '../components/WeekNav'
import { useApp } from '../context'
import { addDays } from '../logic/dates'
import { formatAmount, PIECE } from '../logic/ingredients'
import { shopFinder, shopItemId, shoppingList, SOME, type ShoppingItem } from '../logic/shopping'
import type { Amounts, Extra, Shop } from '../types'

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

/** What the page shows: everything, one shop, or what belongs to no shop (''). */
const ALL = 'all'
/** Each phone remembers which list was open last. */
const VIEW = 'shopping-list'

/** A line on the list, from the weekly plan or added by hand. */
type Line = { shop: string } & ({ item: ShoppingItem } | { extra: Extra })
const isDone = (l: Line) => ('item' in l ? l.item.done : l.extra.done)
const keyOf = (l: Line) => ('item' in l ? `i-${l.item.key}` : l.extra.id)
const nameOf = (l: Line) => ('item' in l ? l.item.name : l.extra.text)

export default function Shopping() {
  const { data, store, monday, day } = useApp()
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState(() => localStorage.getItem(VIEW) ?? ALL)
  const [editing, setEditing] = useState<Shop | 'new' | null>(null)
  const [moving, setMoving] = useState<Line | null>(null)

  const shops = [...data.shops].sort((a, b) => a.createdAt - b.createdAt)
  const shop = shops.find((s) => s.id === chosen)
  const view = shop ? shop.id : chosen === '' && shops.length ? '' : ALL
  const show = (id: string) => {
    setChosen(id)
    localStorage.setItem(VIEW, id)
  }

  const find = shopFinder(data)
  const from = day > monday ? day : monday
  const week = data.entries.filter((e) => e.date >= monday && e.date <= addDays(monday, 6))
  const items = shoppingList(week, data.recipes, data.persons, data.checks[monday] ?? {}, data.household.staples, from)
  const all: Line[] = [
    ...[...data.extras].sort((a, b) => a.createdAt - b.createdAt).map((extra) => ({ extra, shop: find.ofExtra(extra) })),
    ...items.map((item) => ({ item, shop: find.ofIngredient(item.key) })),
  ]
  const lines = view === ALL ? all : all.filter((l) => l.shop === view)
  const isStaple = (l: Line) => 'item' in l && l.item.staple
  const open = lines.filter((l) => !isDone(l) && !isStaple(l))
  const staples = lines.filter((l) => !isDone(l) && isStaple(l))
  const done = lines.filter(isDone)
  const doneExtras = done.flatMap((l) => ('extra' in l ? [l.extra.id] : []))
  const count = (id: string) => all.filter((l) => l.shop === id && !isDone(l) && !isStaple(l)).length

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    store.save('extras', { id: crypto.randomUUID(), text: text.trim(), done: false, createdAt: Date.now(), shop: shop?.id })
    setText('')
  }
  const toggle = (l: Line) => {
    if ('item' in l) store.setCheck(monday, l.item.key, l.item.done ? null : l.item.need)
    else store.save('extras', { ...l.extra, done: !l.extra.done })
  }
  const rows = (list: Line[]) => (
    <ul className="shopping">
      {list.map((l) => (
        <li key={keyOf(l)} className="with-action">
          <button role="checkbox" aria-checked={isDone(l)} onClick={() => toggle(l)}>
            <span className="tick">{isDone(l) && <Icon name="check" />}</span>
            <span className="what"><strong>{nameOf(l)}</strong>{'item' in l && <small>{l.item.dishes.join(', ')}</small>}</span>
            {'item' in l && <span className="amount">{l.item.more && 'noch '}{amountText(l.item.amounts)}</span>}
          </button>
          {shops.length > 0 && !isDone(l) && <button className="round quiet" aria-label={`${nameOf(l)} auf eine andere Liste`} onClick={() => setMoving(l)}><Icon name="shop" /></button>}
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <WeekNav title="Einkaufsliste" />
      <div className="page">
        <div className="chips scroll" role="group" aria-label="Liste">
          {shops.length > 0 && (
            <>
              <button className="chip" aria-pressed={view === ALL} onClick={() => show(ALL)}>Alle</button>
              {shops.map((s) => <button key={s.id} className="chip" aria-pressed={view === s.id} onClick={() => show(s.id)}>{s.name}{count(s.id) > 0 && ` (${count(s.id)})`}</button>)}
              <button className="chip" aria-pressed={view === ''} onClick={() => show('')}>Sonstiges{count('') > 0 && ` (${count('')})`}</button>
            </>
          )}
          <button className="chip" onClick={() => setEditing('new')}>+ Neue Liste</button>
        </div>
        <form className="add" onSubmit={add}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={shop ? `Auf die Liste für ${shop.name}` : 'Noch etwas, z. B. Klopapier'} aria-label="Eigener Eintrag" enterKeyHint="done" />
          <button className="primary" aria-label="Hinzufügen"><Icon name="plus" /></button>
        </form>
        {!all.length && (
          <p className="hint">Für diese Woche ist noch nichts zu kaufen. Sobald im <Link to="/essen">Wochenplan</Link> Rezepte stehen, erscheinen hier die Zutaten.</p>
        )}
        {all.length > 0 && !lines.length && <p className="muted">Auf dieser Liste steht nichts.</p>}
        {view === ALL && shops.length > 0
          ? [...shops, { id: '', name: 'Sonstiges' }].map((s) => {
              const list = open.filter((l) => l.shop === s.id)
              return list.length > 0 && <section key={s.id}><h2>{s.name}</h2>{rows(list)}</section>
            })
          : rows(open)}
        {staples.length > 0 && (
          <section>
            <h2>Habt ihr das noch?</h2>
            {rows(staples)}
          </section>
        )}
        {done.length > 0 && (
          <section>
            <h2>Im Wagen</h2>
            {rows(done)}
            {doneExtras.length > 0 && <button className="plain" onClick={() => store.remove('extras', ...doneExtras)}>Erledigte eigene Einträge entfernen</button>}
          </section>
        )}
        {shop && <div className="actions"><button className="plain" onClick={() => setEditing(shop)}>Liste „{shop.name}“ bearbeiten</button></div>}
      </div>
      {editing && <ShopSheet shop={editing === 'new' ? undefined : editing} onSaved={show} onClose={() => setEditing(null)} />}
      {moving && <MoveSheet line={moving} shops={shops} onClose={() => setMoving(null)} />}
    </>
  )
}

function MoveSheet({ line, shops, onClose }: { line: Line; shops: Shop[]; onClose: () => void }) {
  const { store } = useApp()
  const move = (shop: string) => {
    if ('item' in line) store.save('shopItems', { id: shopItemId(line.item.key), shop })
    else store.save('extras', { ...line.extra, shop: shop || undefined })
    onClose()
  }
  return (
    <Sheet title={`Wo kauft ihr ${nameOf(line)}?`} onClose={onClose}>
      <div className="chips">
        {[...shops, { id: '', name: 'Sonstiges' }].map((s) => <button key={s.id} className="chip" aria-pressed={line.shop === s.id} onClick={() => move(s.id)}>{s.name}</button>)}
      </div>
      {'item' in line && <p className="muted">Die App merkt sich das auch für die nächsten Wochen.</p>}
    </Sheet>
  )
}

function ShopSheet({ shop, onSaved, onClose }: { shop?: Shop; onSaved: (id: string) => void; onClose: () => void }) {
  const { data, store } = useApp()
  const { foodShop } = data.household
  const [name, setName] = useState(shop?.name ?? '')
  const [food, setFood] = useState(!!shop && foodShop === shop.id)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = shop?.id ?? crypto.randomUUID()
    store.save('shops', { id, name: name.trim(), createdAt: shop?.createdAt ?? Date.now() })
    if (food !== (foodShop === id)) store.updateHousehold({ foodShop: food ? id : '' })
    onSaved(id)
    onClose()
  }
  return (
    <Sheet title={shop ? 'Liste bearbeiten' : 'Neue Liste'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Geschäft<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Hofer" /></label>
        <label className="check"><input type="checkbox" checked={food} onChange={(e) => setFood(e.target.checked)} />Zutaten aus dem Wochenplan kommen auf diese Liste</label>
        <div className="actions end">
          {shop && <ConfirmButton label="Löschen" question="Liste löschen? Die Einträge bleiben erhalten." onConfirm={() => { store.remove('shops', shop.id); onClose() }} />}
          <button className="primary">Speichern</button>
        </div>
      </form>
    </Sheet>
  )
}
