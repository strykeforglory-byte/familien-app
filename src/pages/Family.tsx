import { useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react'
import { exportFile, importFile } from '../backup'
import { ConfirmButton } from '../components/ConfirmButton'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { useApp } from '../context'
import { colorOf, PALETTE } from '../logic/calendar'
import { today, WEEKDAYS } from '../logic/dates'
import { MEAL_LABEL, MEALS, type Meal, type Person } from '../types'

const toList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

export default function Family() {
  const { data, store, account, notify } = useApp()
  const [editing, setEditing] = useState<Person | 'new' | null>(null)
  const { slots, staples } = data.household

  const toggleSlot = (meal: Meal, day: number) => {
    const days = slots[meal].includes(day) ? slots[meal].filter((d) => d !== day) : [...slots[meal], day].sort()
    store.updateHousehold({ slots: { ...slots, [meal]: days } })
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportFile(data), null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `familien-app-${today()}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    try {
      notify(`Übernommen: ${importFile(await file.text(), store, data.persons)}`)
    } catch (err) {
      notify((err as Error).message)
    }
    input.value = ''
  }

  return (
    <>
      <header className="band">
        <h1>{data.household.name}</h1>
        <button className="accent" onClick={() => setEditing('new')}><Icon name="plus" />Person</button>
      </header>
      <div className="page">
        <ul className="rows">
          {data.persons.map((p) => (
            <li key={p.id}>
              <button className="row" onClick={() => setEditing(p)}>
                <strong className="with-dot" style={{ '--person': colorOf(p, data.persons) } as CSSProperties}>{p.name}</strong>
                {p.likes.length > 0 && <small>Mag {p.likes.join(', ')}</small>}
                {p.avoids.length > 0 && <small>Isst nicht: {p.avoids.join(', ')}{p.except.length > 0 && ` (außer ${p.except.join(', ')})`}</small>}
                {!p.likes.length && !p.avoids.length && <small>Noch keine Vorlieben eingetragen</small>}
              </button>
            </li>
          ))}
        </ul>
        {!data.persons.length && <p className="hint">Lege alle an, die mitessen oder Termine haben. Kinder brauchen kein eigenes Konto.</p>}

        <h2>Wann plant ihr?</h2>
        {MEALS.map((meal) => (
          <div className="weekdays" key={meal}>
            <span>{MEAL_LABEL[meal]}</span>
            {WEEKDAYS.map((day, i) => (
              <button key={day} className="chip" aria-pressed={slots[meal].includes(i)} aria-label={`${MEAL_LABEL[meal]} am ${day}`} onClick={() => toggleSlot(meal, i)}>{day.slice(0, 2)}</button>
            ))}
          </div>
        ))}

        <h2>Grundvorrat</h2>
        <p className="muted">Diese Zutaten stehen auf der Einkaufsliste extra unter „Habt ihr das noch?“.</p>
        <Staples key={staples.join()} value={staples} onSave={(v) => store.updateHousehold({ staples: v })} />

        {account}

        <h2>Datensicherung</h2>
        <p className="muted">Die Datei enthält alles außer den Fotos. Beim Einlesen kommt der Inhalt dazu, gleiche Einträge werden ersetzt.</p>
        <div className="actions">
          <button className="plain" onClick={download}>Datei speichern</button>
          <label className="button plain">Datei einlesen<input type="file" accept=".json,application/json" onChange={load} hidden /></label>
        </div>
      </div>
      {editing && <PersonSheet person={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function Staples({ value, onSave }: { value: string[]; onSave: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(', '))
  const changed = toList(text).join() !== value.join()
  return (
    <div className="form">
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Grundvorrat, mit Komma getrennt" />
      {changed && <button className="primary" onClick={() => onSave(toList(text))}>Speichern</button>}
    </div>
  )
}

function PersonSheet({ person, onClose }: { person?: Person; onClose: () => void }) {
  const { store, data } = useApp()
  const [color, setColor] = useState(person ? colorOf(person, data.persons) : PALETTE[data.persons.length % PALETTE.length])
  const [name, setName] = useState(person?.name ?? '')
  const [kind, setKind] = useState<Person['kind']>(person?.kind ?? 'adult')
  const [portion, setPortion] = useState(String(person?.portion ?? 1))
  const [likes, setLikes] = useState(person?.likes.join(', ') ?? '')
  const [avoids, setAvoids] = useState(person?.avoids.join(', ') ?? '')
  const [except, setExcept] = useState(person?.except.join(', ') ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    store.save('persons', { id: person?.id ?? crypto.randomUUID(), name: name.trim(), kind, color, portion: Number(portion), likes: toList(likes), avoids: toList(avoids), except: toList(except) })
    onClose()
  }
  const setKindAndPortion = (k: Person['kind']) => {
    setKind(k)
    setPortion(k === 'child' ? '0.5' : '1')
  }
  return (
    <Sheet title={person?.name ?? 'Neue Person'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Name<input required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={kind === 'adult'} onClick={() => setKindAndPortion('adult')}>Erwachsen</button>
          <button type="button" className="chip" aria-pressed={kind === 'child'} onClick={() => setKindAndPortion('child')}>Kind</button>
        </div>
        <div className="swatches" role="group" aria-label="Farbe im Kalender">
          {PALETTE.map((c, i) => <button key={c} type="button" style={{ background: c }} aria-pressed={c === color} aria-label={`Farbe ${i + 1}`} onClick={() => setColor(c)} />)}
        </div>
        <label>Portion
          <select value={portion} onChange={(e) => setPortion(e.target.value)}>
            <option value="0.25">Viertel</option>
            <option value="0.5">Halb</option>
            <option value="0.75">Drei Viertel</option>
            <option value="1">Ganz</option>
            <option value="1.5">Eineinhalb</option>
          </select>
        </label>
        <label>Mag<textarea rows={2} value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="Pizza, Kartoffeln, Mais" /></label>
        <label>Isst nicht<textarea rows={2} value={avoids} onChange={(e) => setAvoids(e.target.value)} placeholder="Fisch" /></label>
        <label>Außer<input value={except} onChange={(e) => setExcept(e.target.value)} placeholder="Fischstäbchen" /></label>
        <p className="muted">Mehrere Angaben mit Komma trennen. Einzelne Gerichte könnt ihr auch direkt im Rezept bewerten.</p>
        <div className="actions end">
          {person && <ConfirmButton label="Entfernen" question={`${person.name} entfernen?`} onConfirm={() => { store.remove('persons', person.id); onClose() }} />}
          <button className="primary">Speichern</button>
        </div>
      </form>
    </Sheet>
  )
}
