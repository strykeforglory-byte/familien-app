import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { HashRouter, MemoryRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Icon, type IconName } from './components/Icon'
import { Context } from './context'
import { mondayOf, today } from './logic/dates'
import Family from './pages/Family'
import Plan from './pages/Plan'
import { RecipeDetail, RecipeEdit, RecipeList } from './pages/Recipes'
import Shopping from './pages/Shopping'
import type { Store } from './store/types'
import type { Data } from './types'

const TABS: [string, IconName, string][] = [
  ['/', 'plan', 'Plan'],
  ['/einkauf', 'cart', 'Einkauf'],
  ['/rezepte', 'book', 'Rezepte'],
  ['/familie', 'people', 'Familie'],
]

export default function App({ store, account, writeError }: { store: Store; account: ReactNode; writeError?: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [monday, setMonday] = useState(() => mondayOf(today()))
  const [toast, setToast] = useState('')
  const timer = useRef(0)

  useEffect(() => store.subscribe(setData, (e) => setError(e.message)), [store])
  const notify = useCallback((message: string) => {
    setToast(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 4000)
  }, [])

  if (error) return <Message title="Daten konnten nicht geladen werden">{error}</Message>
  if (!data) return <Message title="Wird geladen …" />

  // Published previews run in a frame that does not allow "#/path" addresses.
  const Router = import.meta.env.VITE_DEMO ? MemoryRouter : HashRouter
  return (
    <Context value={{ data, store, monday, setMonday, notify, account }}>
      <Router>
        <ScrollToTop />
        <main>
          {writeError && <p className="banner" role="alert">Eine Änderung wurde nicht gespeichert: {writeError}</p>}
          <Routes>
            <Route path="/" element={<Plan />} />
            <Route path="/einkauf" element={<Shopping />} />
            <Route path="/rezepte" element={<RecipeList />} />
            <Route path="/rezepte/neu" element={<RecipeEdit />} />
            <Route path="/rezepte/:id" element={<RecipeDetail />} />
            <Route path="/rezepte/:id/bearbeiten" element={<RecipeEdit />} />
            <Route path="/familie" element={<Family />} />
            <Route path="*" element={<Plan />} />
          </Routes>
        </main>
        <nav className="tabbar">
          {TABS.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{label}</NavLink>
          ))}
        </nav>
      </Router>
      <div className="toast" role="status">{toast && <span>{toast}</span>}</div>
    </Context>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="message">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
