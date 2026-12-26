import { useState } from 'react'
import { useApp } from '../context'
import type { Recipe } from '../types'
import { FitList } from './FitList'

/** Search field for a recipe; whatever was typed can also be used as free text. */
export function RecipePicker({ onRecipe, onText }: { onRecipe: (r: Recipe) => void; onText: (text: string) => void }) {
  const { data } = useApp()
  const [q, setQ] = useState('')
  const text = q.trim()
  const words = text.toLowerCase().split(/\s+/)
  const found = data.recipes
    .filter((r) => words.every((w) => [r.name, ...r.tags].join(' ').toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return (
    <div className="picker">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rezept suchen oder Text eingeben" aria-label="Rezept suchen oder Text eingeben" />
      <div className="chips">
        {(text ? [text] : ['Reste', 'Auswärts', 'Jause']).map((t) => <button key={t} className="chip" onClick={() => onText(t)}>„{t}“ eintragen</button>)}
      </div>
      <ul className="rows">
        {found.map((r) => (
          <li key={r.id}>
            <button className="row" onClick={() => onRecipe(r)}>
              <strong>{r.name}</strong>
              <FitList recipe={r} persons={data.persons} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
