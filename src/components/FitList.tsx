import { fit, fitText } from '../logic/fit'
import type { Person, Recipe } from '../types'

/** How a dish suits the children, e.g. "Anna isst davon Reis". Adults only if they dislike it. */
export function FitList({ recipe, persons }: { recipe: Recipe; persons: Person[] }) {
  const rows = persons
    .map((p) => ({ p, f: fit(recipe, p) }))
    .filter(({ p, f }) => (p.kind === 'child' ? f.status !== 'unknown' : f.status === 'dislikes'))
  if (!rows.length) return null
  return (
    <span className="fits">
      {rows.map(({ p, f }) => <span key={p.id} className={`fit ${f.status}`}>{p.name} {fitText(f)}</span>)}
    </span>
  )
}
