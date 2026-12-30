import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ConfirmButton } from '../components/ConfirmButton'
import { FitList } from '../components/FitList'
import { FoodSwitch } from '../components/FoodSwitch'
import { Icon } from '../components/Icon'
import { useApp } from '../context'
import { fit, fitText } from '../logic/fit'
import { formatIngredient, parseIngredients } from '../logic/ingredients'
import { shrinkPhoto } from '../photo'
import { SEED_RECIPES } from '../seed'
import type { Rating, Recipe } from '../types'

const webLink = (s?: string) => (s && /^https?:\/\//i.test(s) ? s : undefined)

function usePhoto(recipe?: Recipe) {
  const { store } = useApp()
  const [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null)
  const id = recipe?.hasPhoto ? recipe.id : undefined
  useEffect(() => {
    let active = true
    // Without a connection the photo is simply missing.
    if (id) store.getPhoto(id).then((u) => active && setLoaded({ id, url: u }), () => {})
    return () => { active = false }
  }, [store, id])
  return loaded && loaded.id === id ? loaded.url : null
}

export function RecipeList() {
  const { data, store } = useApp()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const tags = [...new Set(data.recipes.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, 'de'))
  const found = data.recipes
    .filter((r) => (!tag || r.tags.includes(tag)) && [r.name, ...r.ingredients.map((i) => i.name)].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return (
    <>
      <header className="band">
        <h1>Rezepte</h1>
        <Link className="button accent" to="/rezepte/neu"><Icon name="plus" />Neues Rezept</Link>
      </header>
      <div className="page">
        <FoodSwitch />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name oder Zutat" aria-label="Rezepte durchsuchen" />
        <div className="chips scroll">
          {tags.map((t) => <button key={t} className="chip" aria-pressed={t === tag} onClick={() => setTag(t === tag ? '' : t)}>{t}</button>)}
        </div>
        {!data.recipes.length && (
          <div className="hint">
            <p>Noch keine Rezepte.</p>
            <button className="primary" onClick={() => store.save('recipes', ...SEED_RECIPES)}>{SEED_RECIPES.length} Startrezepte laden</button>
          </div>
        )}
        <ul className="rows">
          {found.map((r) => (
            <li key={r.id}>
              <Link className="row" to={`/rezepte/${r.id}`}>
                <strong>{r.name}</strong>
                {r.minutes && <small>{r.minutes} Min.</small>}
                <FitList recipe={r} persons={data.persons} />
              </Link>
            </li>
          ))}
        </ul>
        {data.recipes.length > 0 && !found.length && <p className="muted">Kein Rezept passt zu dieser Suche.</p>}
      </div>
    </>
  )
}

export function RecipeDetail() {
  const { id } = useParams()
  const { data, store } = useApp()
  const navigate = useNavigate()
  const recipe = data.recipes.find((r) => r.id === id)
  const photo = usePhoto(recipe)
  if (!recipe) return <div className="page"><p>Dieses Rezept gibt es nicht mehr.</p><Link to="/rezepte">Alle Rezepte</Link></div>

  const rate = (personId: string, rating: Rating) => {
    const ratings = { ...recipe.ratings }
    if (ratings[personId] === rating) delete ratings[personId]
    else ratings[personId] = rating
    store.save('recipes', { ...recipe, ratings })
  }
  const link = webLink(recipe.link)
  return (
    <>
      <header className="band">
        <button className="back" onClick={() => navigate(-1)}><Icon name="prev" />Zurück</button>
        <h1>{recipe.name}</h1>
        <p>{[recipe.minutes && `${recipe.minutes} Min.`, `${recipe.servings} Portionen`, ...recipe.tags].filter(Boolean).join(', ')}</p>
      </header>
      <div className="page">
        {photo && <img className="photo" src={photo} alt={recipe.name} />}
        <h2>Zutaten</h2>
        <ul className="ingredients">{recipe.ingredients.map((i, n) => <li key={n}>{formatIngredient(i)}</li>)}</ul>
        <h2>Zubereitung</h2>
        <ol className="steps">{recipe.steps.split('\n').filter((s) => s.trim()).map((s, n) => <li key={n}>{s}</li>)}</ol>
        {link && <a href={link} target="_blank" rel="noreferrer">Zum Originalrezept</a>}
        {data.persons.length > 0 && <h2>Wem schmeckt das?</h2>}
        <ul className="ratings">
          {data.persons.map((p) => (
            <li key={p.id}>
              <span><strong>{p.name}</strong><small>{fitText(fit(recipe, p))}</small></span>
              <button className="chip" aria-pressed={recipe.ratings?.[p.id] === 'likes'} onClick={() => rate(p.id, 'likes')}>mag</button>
              <button className="chip" aria-pressed={recipe.ratings?.[p.id] === 'dislikes'} onClick={() => rate(p.id, 'dislikes')}>mag nicht</button>
            </li>
          ))}
        </ul>
        <div className="actions">
          <Link className="button primary" to={`/rezepte/${recipe.id}/bearbeiten`}>Bearbeiten</Link>
          <ConfirmButton label="Löschen" question="Rezept für alle löschen?" onConfirm={() => { store.remove('recipes', recipe.id); navigate('/rezepte', { replace: true }) }} />
        </div>
      </div>
    </>
  )
}

export function RecipeEdit() {
  const { id } = useParams()
  const { data, store, notify } = useApp()
  const navigate = useNavigate()
  const old = data.recipes.find((r) => r.id === id)
  const [name, setName] = useState(old?.name ?? '')
  const [servings, setServings] = useState(String(old?.servings ?? 4))
  const [minutes, setMinutes] = useState(old?.minutes ? String(old.minutes) : '')
  const [ingredients, setIngredients] = useState(old?.ingredients.map(formatIngredient).join('\n') ?? '')
  const [steps, setSteps] = useState(old?.steps ?? '')
  const [tags, setTags] = useState(old?.tags.join(', ') ?? '')
  const [link, setLink] = useState(old?.link ?? '')
  const oldPhoto = usePhoto(old)
  // undefined = unchanged, null = removed
  const [photo, setPhoto] = useState<string | null | undefined>(undefined)
  const shown = photo === undefined ? oldPhoto : photo

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setPhoto(await shrinkPhoto(file))
    } catch {
      notify('Dieses Bild konnte nicht gelesen werden.')
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const recipe: Recipe = {
      ...old,
      id: old?.id ?? crypto.randomUUID(),
      name: name.trim(),
      servings: Math.max(1, Number(servings) || 4),
      minutes: Number(minutes) || undefined,
      ingredients: parseIngredients(ingredients),
      steps: steps.trim(),
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      link: link.trim() || undefined,
      hasPhoto: photo === undefined ? old?.hasPhoto : photo !== null,
    }
    if (photo !== undefined) store.setPhoto(recipe.id, photo)
    store.save('recipes', recipe)
    if (old) navigate(-1)
    else navigate(`/rezepte/${recipe.id}`, { replace: true })
  }

  return (
    <>
      <header className="band"><h1>{old ? 'Rezept bearbeiten' : 'Neues Rezept'}</h1></header>
      <form className="page form" onSubmit={submit}>
        <label>Name<input required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="pair">
          <label>Portionen<input type="number" min="1" max="30" required value={servings} onChange={(e) => setServings(e.target.value)} /></label>
          <label>Minuten<input type="number" min="0" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
        </div>
        <label>Zutaten, eine pro Zeile<textarea rows={8} value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={'500 g Kartoffeln\n2 Eier\n½ Bund Petersilie\nSalz'} /></label>
        <label>Zubereitung, ein Schritt pro Zeile<textarea rows={6} value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
        <label>Schlagworte, mit Komma getrennt<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Nudeln, schnell, Kinder mögen es" /></label>
        <label>Link zum Original<input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></label>
        <label>Foto<input type="file" accept="image/*" onChange={pick} /></label>
        {shown && <div><img className="photo" src={shown} alt="" /><button type="button" className="plain" onClick={() => setPhoto(null)}>Foto entfernen</button></div>}
        <div className="actions end">
          <button type="button" className="plain" onClick={() => navigate(-1)}>Abbrechen</button>
          <button className="primary">Speichern</button>
        </div>
      </form>
    </>
  )
}
