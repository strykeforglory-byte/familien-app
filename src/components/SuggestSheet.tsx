import { useState } from 'react'
import { useApp } from '../context'
import { today, weekday, WEEKDAYS } from '../logic/dates'
import { suggestOne, suggestWeek, type Suggestion } from '../logic/suggest'
import { MEAL_LABEL } from '../types'
import { FitList } from './FitList'
import { Icon } from './Icon'
import { Sheet } from './Sheet'

/** Preview of a suggested week. Nothing is saved before "Übernehmen". */
export function SuggestSheet({ onClose }: { onClose: () => void }) {
  const { data, store, monday } = useApp()
  const [list, setList] = useState<Suggestion[]>(() => suggestWeek(data, monday, today()))
  const [seen, setSeen] = useState<string[]>([])

  const reroll = (i: number) => {
    const others = list.filter((_, j) => j !== i)
    const exclude = [...seen, list[i].recipe.id]
    const next = suggestOne(list[i], data, others, new Set(exclude), list[i].isNew)
    if (!next) return setSeen([])
    setSeen(exclude)
    setList(list.map((s, j) => (j === i ? next : s)))
  }
  const accept = () => {
    const eaters = data.persons.map((p) => p.id)
    store.save('entries', ...list.map((s) => ({ id: crypto.randomUUID(), date: s.date, meal: s.meal, title: s.recipe.name, recipeId: s.recipe.id, eaters, guests: 0 })))
    onClose()
  }

  return (
    <Sheet title="Vorschlag für die Woche" onClose={onClose}>
      <p className="muted">Würfle einzelne Gerichte neu oder nimm sie heraus. Auch nach dem Übernehmen bleibt alles änderbar.</p>
      <ul className="suggestions">
        {list.map((s, i) => (
          <li key={`${s.date}${s.meal}`}>
            <div>
              <small>{WEEKDAYS[weekday(s.date)]}, {MEAL_LABEL[s.meal]}{s.isNew && <mark>Neu</mark>}</small>
              <strong>{s.recipe.name}</strong>
              <FitList recipe={s.recipe} persons={data.persons} />
            </div>
            <button className="round" onClick={() => reroll(i)} aria-label={`${s.recipe.name} neu würfeln`}><Icon name="dice" /></button>
            <button className="round" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label={`${s.recipe.name} herausnehmen`}><Icon name="close" /></button>
          </li>
        ))}
      </ul>
      {!list.length && <p>Hier ist kein Platz frei, für den es einen Vorschlag gibt.</p>}
      <div className="actions end sticky">
        <button className="plain" onClick={() => { setSeen([]); setList(suggestWeek(data, monday, today())) }}>Alles neu</button>
        <button className="primary" onClick={accept} disabled={!list.length}>Übernehmen</button>
      </div>
    </Sheet>
  )
}
