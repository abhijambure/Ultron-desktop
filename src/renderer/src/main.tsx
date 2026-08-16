import './assets/main.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { useAppStore } from './store/useAppStore'

// Global keyboard shortcuts
document.addEventListener('keydown', (e) => {
  const store = useAppStore.getState()

  // Ctrl+K — focus search (handled in Header)
  if (e.ctrlKey && e.key === 'k') {
    e.preventDefault()
  }

  // Ctrl+L — clear chat
  if (e.ctrlKey && e.key === 'l') {
    e.preventDefault()
    if (store.activeView === 'chat') {
      store.clearMessages()
      store.addToast({ type: 'info', title: 'Chat cleared' })
    }
  }

  // Ctrl+Shift+V — voice mode
  if (e.ctrlKey && e.shiftKey && e.key === 'V') {
    e.preventDefault()
    store.setActiveView('voice')
  }

  // Ctrl+, — settings
  if (e.ctrlKey && e.key === ',') {
    e.preventDefault()
    store.setActiveView('settings')
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
