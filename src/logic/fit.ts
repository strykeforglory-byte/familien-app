import type { Person, Recipe } from '../types'

export type FitStatus = 'likes' | 'partly' | 'dislikes' | 'unknown'
export interface Fit {
  status: FitStatus
  /** For 'partly': the liked parts, e.g. the rice next to the fish. */
  parts: string[]
}

const tokens = (s: string) => s.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean)
const stem = (t: string) => (t.length > 4 ? t.replace(/(en|n|e)$/, '') : t)

/** Start of a word ("Nudelauflauf") or end of a compound ("Butternudeln"), but not "Eis" in "Reis". */
const matches = (word: string, wanted: string, compounds: boolean) =>
  word.startsWith(wanted) || (compounds && word.length >= wanted.length + 3 && stem(word).endsWith(wanted))

/** True if every word of `term` appears in `text`. */
function mentions(text: string, term: string, compounds = true): boolean {
  const words = tokens(text)
  const wanted = tokens(term).map(stem)
  return wanted.length > 0 && wanted.every((w) => words.some((t) => matches(t, w, compounds)))
}

export function fit(recipe: Recipe, person: Person): Fit {
  const rating = recipe.ratings?.[person.id]
  if (rating) return { status: rating, parts: [] }

  // Compounds are ignored in ingredients: "Gemüsesuppe" as stock does not make a dish a soup.
  const inRecipe = (term: string) =>
    [recipe.name, ...recipe.tags].some((t) => mentions(t, term)) || recipe.ingredients.some((i) => mentions(i.name, term, false))
  const avoided = person.avoids.some(inRecipe) && !person.except.some(inRecipe)

  // What comes after "mit" is a side: liking rice does not mean liking "Ofenlachs mit Reis".
  const main = recipe.name.split(' mit ')[0]
  if (!avoided && [...person.likes, ...person.except].some((term) => mentions(main, term))) return { status: 'likes', parts: [] }
  const parts = person.likes.filter(inRecipe)
  if (parts.length) return { status: 'partly', parts }
  return { status: avoided ? 'dislikes' : 'unknown', parts: [] }
}

export function fitText({ status, parts }: Fit): string {
  switch (status) {
    case 'likes': return 'mag das'
    case 'partly': return `isst davon ${parts.join(', ')}`
    case 'dislikes': return 'isst das nicht'
    case 'unknown': return 'noch unbekannt'
  }
}
