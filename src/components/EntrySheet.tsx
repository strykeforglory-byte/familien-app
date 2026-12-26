import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context'
import { formatDay, weekday, WEEKDAYS } from '../logic/dates'
import { suggestOne, type Slot } from '../logic/suggest'
import { MEAL_LABEL, type Entry } from '../types'
import { FitList } from './FitList'
import { Icon } from './Icon'
import { RecipePicker } from './RecipePicker'
import { Sheet } from './Sheet'

export type EntryTarget = { slot: Slot } | { entryId: string }

/** Add a dish to a meal, or change an existing one. Changes are saved immediately. */
export function EntrySheet({ target, onClose }: { target: EntryTarget; onClose: () => void }) {
  const { data, store } = useApp()
  const [entryId, setEntryId] = useState('entryId' in target ? target.entryId : undefined)
  const [picking, setPicking] = useState('slot' in target)
  // Dishes already shown while rolling, so the dice never go back and forth between two.
  const [seen, setSeen] = useState<string[]>([])

  const entry = data.entries.find((e) => e.id === entryId)
  const slot: Slot | undefined = entry ?? ('slot' in target ? target.slot : undefined)
  if (!slot) return null
  const recipe = data.recipes.find((r) => r.id === entry?.recipeId)
  const title = `${WEEKDAYS[weekday(slot.date)]} ${formatDay(slot.date)}, ${MEAL_LABEL[slot.meal]}`

  const put = (dish: Pick<Entry, 'title' | 'recipeId'>) => {
    const base = entry ?? { id: crypto.randomUUID(), date: slot.date, meal: slot.meal, eaters: data.persons.map((p) => p.id), guests: 0 }
    store.save('entries', { ...base, title: dish.title, recipeId: dish.recipeId })
    setEntryId(base.id)
    setPicking(false)
  }
  const roll = () => {
    const exclude = new Set([...seen, ...(entry?.recipeId ? [entry.recipeId] : [])])
    const next = suggestOne(slot, data, [], exclude, undefined) ?? suggestOne(slot, data, [], new Set(entry?.recipeId ? [entry.recipeId] : []), undefined)
    if (!next) return
    setSeen(exclude.size >= data.recipes.length - 1 ? [] : [...exclude])
    put({ title: next.recipe.name, recipeId: next.recipe.id })
  }

  if (picking || !entry) {
    return (
      <Sheet title={title} onClose={onClose}>
        <button className="soft wide" onClick={roll}><Icon name="dice" />Etwas vorschlagen</button>
        <RecipePicker onRecipe={(r) => put({ title: r.name, recipeId: r.id })} onText={(t) => put({ title: t, recipeId: undefined })} />
      </Sheet>
    )
  }

  const toggle = (id: string) =>
    store.save('entries', { ...entry, eaters: entry.eaters.includes(id) ? entry.eaters.filter((x) => x !== id) : [...entry.eaters, id] })
  const guests = (n: number) => store.save('entries', { ...entry, guests: Math.max(0, n) })

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="dish">
        <h3>{recipe?.name ?? entry.title}</h3>
        {recipe && <FitList recipe={recipe} persons={data.persons.filter((p) => entry.eaters.includes(p.id))} />}
        <div className="actions">
          <button className="soft" onClick={roll}><Icon name="dice" />Neu würfeln</button>
          <button className="plain" onClick={() => setPicking(true)}>Anderes wählen</button>
          {recipe && <Link className="button plain" to={`/rezepte/${recipe.id}`}>Rezept ansehen</Link>}
        </div>
      </div>
      <h4>Wer isst mit?</h4>
      <div className="chips">
        {data.persons.map((p) => (
          <button key={p.id} className="chip" aria-pressed={entry.eaters.includes(p.id)} onClick={() => toggle(p.id)}>{p.name}</button>
        ))}
        {!data.persons.length && <p className="muted">Lege zuerst unter „Familie“ die Personen an.</p>}
      </div>
      <div className="stepper">
        <span>Gäste</span>
        <button className="round" onClick={() => guests(entry.guests - 1)} disabled={entry.guests === 0} aria-label="Ein Gast weniger"><Icon name="minus" /></button>
        <output>{entry.guests}</output>
        <button className="round" onClick={() => guests(entry.guests + 1)} aria-label="Ein Gast mehr"><Icon name="plus" /></button>
      </div>
      <div className="actions end">
        <button className="danger" onClick={() => { store.remove('entries', entry.id); onClose() }}>Aus dem Plan nehmen</button>
        <button className="primary" onClick={onClose}>Fertig</button>
      </div>
    </Sheet>
  )
}
