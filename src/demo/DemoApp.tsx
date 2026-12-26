import { useMemo } from 'react'
import App from '../App'
import { importFile } from '../backup'
import { SEED_RECIPES } from '../seed'
import { memoryStore } from '../store/memoryStore'
import { DEFAULT_SLOTS, DEFAULT_STAPLES } from '../types'

const EXAMPLE = JSON.stringify({
  app: 'familien-app',
  version: 1,
  persons: [
    { id: 'demo-1', name: 'Alex', kind: 'adult' },
    { id: 'demo-2', name: 'Kim', kind: 'adult' },
    { id: 'demo-3', name: 'Mia', kind: 'child', likes: ['Pizza', 'Kartoffeln', 'Mais', 'Suppe'], avoids: ['Fisch'], except: ['Fischstäbchen'] },
  ],
})

/** The whole app without login or server. Nothing is stored. */
export default function DemoApp() {
  const store = useMemo(() => {
    const s = memoryStore({
      household: { id: 'demo', name: 'Unsere Familie', members: [], slots: DEFAULT_SLOTS, staples: DEFAULT_STAPLES },
      persons: [], recipes: SEED_RECIPES, entries: [], extras: [], checks: {},
    })
    importFile(EXAMPLE, s)
    return s
  }, [])
  return (
    <App
      store={store}
      account={<section><h2>Gemeinsam nutzen</h2><p className="muted">In der Vorschau gibt es keine Anmeldung, und beim Neuladen beginnt sie von vorn. In der fertigen App lädst du hier andere mit einem Link ein.</p></section>}
    />
  )
}
