import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import '@fontsource-variable/figtree'
import './index.css'
import { Message } from './App'

if (!import.meta.env.VITE_DEMO) registerSW({ immediate: true })

const Root = import.meta.env.VITE_DEMO ? lazy(() => import('./demo/DemoApp')) : lazy(() => import('./cloud/CloudApp'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<Message title="Wird geladen …" />}>
      <Root />
    </Suspense>
  </StrictMode>,
)
