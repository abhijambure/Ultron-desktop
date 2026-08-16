import { useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useAppStore } from './store/useAppStore'
import SplashScreen from './components/SplashScreen'
import Dashboard from './components/Dashboard'

export default function App(): React.JSX.Element {
  const { splashDone, setBackendStatus, setActiveView, clearMessages } = useAppStore()

  useEffect(() => {
    // ── Backend status pushed by Electron main process ──────────────────────
    const unsubStatus = window.ultron?.onBackendStatus((status) => {
      setBackendStatus(status === 'online' ? 'online' : 'offline')
    })

    // ── Tray context-menu actions ────────────────────────────────────────────
    const unsubTray = window.ultron?.onTrayAction((action) => {
      switch (action) {
        case 'new-chat':
          setActiveView('chat')
          clearMessages()
          break
        case 'voice-mode':
          setActiveView('voice')
          break
        case 'settings':
          setActiveView('settings')
          break
        case 'backend-restarted':
          setBackendStatus('checking')
          break
      }
    })

    return () => {
      unsubStatus?.()
      unsubTray?.()
    }
  }, [])

  return (
    <AnimatePresence mode="wait">
      {!splashDone ? (
        <SplashScreen key="splash" />
      ) : (
        <Dashboard key="dashboard" />
      )}
    </AnimatePresence>
  )
}
