import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './lib/i18n'
import './index.css'
import App from './App'

async function enableMocks() {
  if (import.meta.env.VITE_USE_MOCKS === 'false') return
  const { worker } = await import('./mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass' })
}

void enableMocks().then(() => {
  const root = document.getElementById('root')
  if (!root) throw new Error('Root element was not found.')
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
