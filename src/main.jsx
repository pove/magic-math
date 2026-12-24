import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { ErrorBoundary, GlobalCrashOverlay } from './components/CrashOverlay.jsx'
import './index.css'

// After a new version is published, a tab left open still asks for the old
// file names, which no longer exist. Reload to pick up the new version — at
// most once every 10 s, so being offline can't cause a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'magic_school_reloaded_at'
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 10_000) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return
  }
  event.preventDefault()
  window.location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GlobalCrashOverlay />
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
