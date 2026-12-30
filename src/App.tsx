import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { HashRouter, MemoryRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { Icon, type IconName } from './components/Icon'
import { Context } from './context'
import { mondayOf, today } from './logic/dates'
import Calendar from './pages/Calendar'
import Family from './pages/Family'
import Home from './pages/Home'
import Plan from './pages/Plan'
import { RecipeDetail, RecipeEdit, RecipeList } from './pages/Recipes'
import Shopping from './pages/Shopping'
import Tasks from './pages/Tasks'
import type { Store } from './store/types'
import type { Data } from './types'

const TABS: [string, IconName, string][] = [
  ['/', 'home', 'Heute'],
  ['/kalender', 'plan', 'Kalender'],
  ['/essen', 'meal', 'Essen'],
  ['/einkauf', 'cart', 'Einkauf'],
  ['/familie', 'people', 'Familie'],
]

export default function App({ store, account, background, writeError }: { store: Store; account: ReactNode; background?: ReactNode; writeError?: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [synced, setSynced] = useState(false)
  const [error, setError] = useState('')
  const [monday, setMonday] = useState(() => mondayOf(today()))
  const [toast, setToast] = useState('')
  const timer = useRef(0)

  const { day, time } = useNow()

  useEffect(() => store.subscribe((d, s) => { setData(d); setSynced(s) }, (e) => setError(e.message)), [store])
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
    <Context value={{ day, time, synced, data, store, monday, setMonday, notify, account }}>
      {background}
      <Router>
        <ScrollToTop />
        <main>
          {writeError && <p className="banner" role="alert">Eine Änderung wurde nicht gespeichert: {writeError}</p>}
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/kalender" element={<Calendar />} />
            <Route path="/aufgaben" element={<Tasks />} />
            <Route path="/essen" element={<Plan />} />
            <Route path="/einkauf" element={<Shopping />} />
            <Route path="/rezepte" element={<RecipeList />} />
            <Route path="/rezepte/neu" element={<RecipeEdit />} />
            <Route path="/rezepte/:id" element={<RecipeDetail />} />
            <Route path="/rezepte/:id/bearbeiten" element={<RecipeEdit />} />
            <Route path="/familie" element={<Family />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        <nav className="tabbar">
          <Tabs />
        </nav>
      </Router>
      <div className="toast" role="status">{toast && <span>{toast}</span>}</div>
    </Context>
  )
}

function Tabs() {
  const { pathname } = useLocation()
  // Pages without a tab of their own belong to one of these.
  const current = pathname.startsWith('/rezepte') ? '/essen' : pathname === '/aufgaben' ? '/' : pathname
  return TABS.map(([to, icon, label]) => (
    <Link key={to} to={to} className={to === current ? 'active' : ''} aria-current={to === current ? 'page' : undefined}><Icon name={icon} />{label}</Link>
  ))
}

const readClock = () => ({ day: today(), time: new Date().toTimeString().slice(0, 5) })

/** Date and time, kept current also when the app stays open overnight. */
function useNow() {
  const [now, setNow] = useState(readClock)
  useEffect(() => {
    const check = () => setNow(readClock)
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return now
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
