import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Chrome, Code, Camera, Terminal, Calculator, Lock,
  Power, RotateCcw, Volume2, Clipboard, FolderOpen,
  Globe, Monitor, Cpu, AlertTriangle
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { useConfirmation } from '../../hooks/useConfirmation'

const BASE = 'http://127.0.0.1:8000'

interface Action {
  id: string
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  color: string
  category: string
  dangerous?: boolean
  handler: () => Promise<{ success: boolean; message?: string }>
}

interface ConfirmState { action: Action | null }

export default function AutomationView(): React.JSX.Element {
  const { addToast, backendStatus } = useAppStore()
  const { confirmSystem } = useConfirmation()
  const [running, setRunning] = useState<string | null>(null)

  const post = async (path: string, params: Record<string, unknown> = {}): Promise<{ success: boolean }> => {
    const r = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params }),
    })
    if (!r.ok) {
      const d = await r.json().catch(() => ({}))
      throw new Error(d.detail || `HTTP ${r.status}`)
    }
    return r.json()
  }

  const run = async (action: Action): Promise<void> => {
    // Request confirmation for dangerous actions
    if (action.dangerous) {
      const actionType = action.id as 'shutdown' | 'restart' | 'sleep' | 'lock'
      const confirmed = await confirmSystem(actionType)
      if (!confirmed) return
    }
    
    // Execute action
    setRunning(action.id)
    try {
      await action.handler()
      addToast({ type: 'success', title: action.label, message: 'Done' })
    } catch (e: unknown) {
      addToast({ type: 'error', title: action.label, message: e instanceof Error ? e.message : 'Failed' })
    } finally {
      setRunning(null)
    }
  }

  const actions: Action[] = [
    {
      id: 'screenshot', label: 'Screenshot', icon: Camera, color: 'text-purple-400', category: 'System',
      handler: async () => {
        const r = await post('/automation/screenshot')
        return { success: true }
      }
    },
    {
      id: 'clipboard_read', label: 'Read Clipboard', icon: Clipboard, color: 'text-cyan-400', category: 'System',
      handler: async () => {
        const r = await fetch(`${BASE}/automation/clipboard`).then(x => x.json())
        addToast({ type: 'info', title: 'Clipboard', message: r.text?.slice(0, 80) || '(empty)' })
        return { success: true }
      }
    },
    {
      id: 'open_chrome', label: 'Open Chrome', icon: Chrome, color: 'text-blue-400', category: 'Apps',
      handler: () => post('/automation/open/chrome')
    },
    {
      id: 'open_vscode', label: 'Open VS Code', icon: Code, color: 'text-blue-500', category: 'Apps',
      handler: () => post('/automation/open/vscode')
    },
    {
      id: 'open_terminal', label: 'Open Terminal', icon: Terminal, color: 'text-green-400', category: 'Apps',
      handler: () => post('/automation/open/terminal')
    },
    {
      id: 'open_calc', label: 'Calculator', icon: Calculator, color: 'text-yellow-400', category: 'Apps',
      handler: () => post('/automation/open/calculator')
    },
    {
      id: 'open_explorer', label: 'File Explorer', icon: FolderOpen, color: 'text-amber-400', category: 'Apps',
      handler: () => post('/automation/open/explorer')
    },
    {
      id: 'open_browser', label: 'Open Browser', icon: Globe, color: 'text-teal-400', category: 'Apps',
      handler: () => post('/automation/open-url', { url: 'https://google.com' })
    },
    {
      id: 'lock', label: 'Lock PC', icon: Lock, color: 'text-orange-400', category: 'Power',
      handler: () => post('/automation/lock')
    },
    {
      id: 'sleep', label: 'Sleep', icon: Monitor, color: 'text-indigo-400', category: 'Power',
      handler: () => post('/automation/sleep')
    },
    {
      id: 'restart', label: 'Restart', icon: RotateCcw, color: 'text-orange-500', category: 'Power',
      dangerous: true,
      handler: () => post('/automation/restart', { confirmed: true })
    },
    {
      id: 'shutdown', label: 'Shutdown', icon: Power, color: 'text-red-400', category: 'Power',
      dangerous: true,
      handler: () => post('/automation/shutdown', { confirmed: true })
    },
  ]

  const categories = [...new Set(actions.map((a) => a.category))]

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-3 border-b border-white/5 flex-shrink-0">
        <h2 className="text-sm font-semibold text-white">Automation</h2>
        <p className="text-[11px] text-gray-500">Control your system with one click</p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {backendStatus !== 'online' && (
          <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs">
            <AlertTriangle size={14} /> Backend offline — start it to use automation
          </div>
        )}

        <div className="flex flex-col gap-6">
          {categories.map((cat) => (
            <div key={cat}>
              <h3 className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-3">{cat}</h3>
              <div className="grid grid-cols-4 gap-3">
                {actions.filter((a) => a.category === cat).map((action) => {
                  const Icon = action.icon
                  const isRunning = running === action.id
                  return (
                    <motion.button
                      key={action.id}
                      whileHover={{ scale: 1.04, y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => run(action)}
                      disabled={isRunning || backendStatus !== 'online'}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all group ${
                        action.dangerous
                          ? 'border-red-500/20 hover:border-red-500/40 hover:bg-red-500/5'
                          : 'border-white/5 hover:border-blue-500/20 hover:bg-white/5'
                      } disabled:opacity-40`}
                    >
                      <div className={`w-10 h-10 rounded-xl bg-white/5 group-hover:bg-white/10 flex items-center justify-center transition-colors ${isRunning ? 'animate-pulse' : ''}`}>
                        <Icon size={18} className={action.dangerous ? 'text-red-400' : action.color} />
                      </div>
                      <span className="text-[11px] text-gray-400 group-hover:text-gray-200 text-center leading-tight transition-colors">
                        {action.label}
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
