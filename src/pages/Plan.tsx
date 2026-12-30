import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EntrySheet, type EntryTarget } from '../components/EntrySheet'
import { FoodSwitch } from '../components/FoodSwitch'
import { Icon } from '../components/Icon'
import { SuggestSheet } from '../components/SuggestSheet'
import { WeekNav } from '../components/WeekNav'
import { useApp } from '../context'
import { formatDay, today, weekday, WEEKDAYS, weekDays } from '../logic/dates'
import { openSlots } from '../logic/suggest'
import { MEAL_LABEL, MEALS, type Entry, type Meal } from '../types'

export default function Plan() {
  const { data, monday } = useApp()
  const [target, setTarget] = useState<EntryTarget | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const now = today()
  // Days that are over are only worth showing if something was planned.
  const days = weekDays(monday).filter((d) => d >= now || data.entries.some((e) => e.date === d))
  const open = openSlots(data, monday, now).length

  return (
    <>
      <WeekNav title="Wochenplan" />
      <div className="page">
        <FoodSwitch />
        {!data.persons.length && (
          <p className="hint">Lege zuerst fest, <Link to="/familie">wer zur Familie gehört</Link> und was jeder mag. Dann passen Vorschläge und Mengen.</p>
        )}
        {open > 0 && data.recipes.length > 0 && (
          <button className="primary wide" onClick={() => setSuggesting(true)}><Icon name="dice" />Woche vorschlagen</button>
        )}
        {!days.length && <p className="muted">In dieser Woche war nichts geplant.</p>}
        <ol className="days">
          {days.map((date) => (
            <li key={date} className={date === now ? 'day now' : date < now ? 'day past' : 'day'}>
              <h2>{WEEKDAYS[weekday(date)]} <span>{date === now ? 'heute' : formatDay(date)}</span></h2>
              <DayMeals date={date} onOpen={setTarget} />
            </li>
          ))}
        </ol>
      </div>
      {target && <EntrySheet target={target} onClose={() => setTarget(null)} />}
      {suggesting && <SuggestSheet onClose={() => setSuggesting(false)} />}
    </>
  )
}

function DayMeals({ date, onOpen }: { date: string; onOpen: (t: EntryTarget) => void }) {
  const { data } = useApp()
  const entriesOf = (meal: Meal) => data.entries.filter((e) => e.date === date && e.meal === meal)
  const past = date < today()
  const shown = MEALS.filter((m) => entriesOf(m).length || (!past && data.household.slots[m].includes(weekday(date))))
  const hidden = past ? [] : MEALS.filter((m) => !shown.includes(m))
  return (
    <>
      {shown.map((meal) => {
        const entries = entriesOf(meal)
        return (
          <div className="meal" key={meal}>
            <span className="meal-label">{MEAL_LABEL[meal]}</span>
            <div className="dishes">
              {entries.map((e) => <Dish key={e.id} entry={e} onOpen={() => onOpen({ entryId: e.id })} />)}
              {!entries.length && <button className="empty" onClick={() => onOpen({ slot: { date, meal } })}>Gericht wählen</button>}
            </div>
            {entries.length > 0 && (
              <button className="round quiet" onClick={() => onOpen({ slot: { date, meal } })} aria-label={`Weiteres Gericht, ${WEEKDAYS[weekday(date)]} ${MEAL_LABEL[meal]}`}><Icon name="plus" /></button>
            )}
          </div>
        )
      })}
      {hidden.map((meal) => <button key={meal} className="add-meal" onClick={() => onOpen({ slot: { date, meal } })}>+ {MEAL_LABEL[meal]}</button>)}
    </>
  )
}

function Dish({ entry, onOpen }: { entry: Entry; onOpen: () => void }) {
  const { data } = useApp()
  const recipe = data.recipes.find((r) => r.id === entry.recipeId)
  const eaters = data.persons.filter((p) => entry.eaters.includes(p.id))
  const everyone = eaters.length === data.persons.length
  const who = [everyone ? '' : eaters.map((p) => p.name).join(', ') || 'niemand', entry.guests ? `${entry.guests} ${entry.guests === 1 ? 'Gast' : 'Gäste'}` : ''].filter(Boolean)
  return (
    <button className="dish-button" onClick={onOpen}>
      <strong>{recipe?.name ?? entry.title}</strong>
      {who.length > 0 && <small>{everyone ? `alle und ${who[0]}` : who.join(' und ')}</small>}
    </button>
  )
}
