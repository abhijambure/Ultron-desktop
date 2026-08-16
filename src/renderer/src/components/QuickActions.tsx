import { motion } from 'framer-motion'
import {
  Chrome, Code, Camera, Search, FileText, Terminal,
  Calculator, Power, RotateCcw, Lock, Download, Folder
} from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

interface Action {
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  color: string
  action: () => void
}

export default function QuickActions(): React.JSX.Element {
  const { addToast } = useAppStore()
  const stub = (label: string): void => addToast({ type: 'info', title: label, message: 'Coming soon' })

  const actions: Action[] = [
    { label: 'Open Chrome', icon: Chrome, color: 'text-blue-400', action: () => stub('Opening Chrome') },
    { label: 'VS Code', icon: Code, color: 'text-blue-500', action: () => stub('Opening VS Code') },
    { label: 'Screenshot', icon: Camera, color: 'text-purple-400', action: () => stub('Screenshot') },
    { label: 'Search Files', icon: Search, color: 'text-cyan-400', action: () => stub('File Search') },
    { label: 'Summarize PDF', icon: FileText, color: 'text-orange-400', action: () => stub('Summarize PDF') },
    { label: 'Terminal', icon: Terminal, color: 'text-green-400', action: () => stub('Opening Terminal') },
    { label: 'Calculator', icon: Calculator, color: 'text-yellow-400', action: () => stub('Calculator') },
    { label: 'Shutdown', icon: Power, color: 'text-red-400', action: () => stub('Shutdown') },
    { label: 'Restart', icon: RotateCcw, color: 'text-orange-400', action: () => stub('Restart') },
    { label: 'Lock PC', icon: Lock, color: 'text-gray-400', action: () => stub('Locking PC') },
    { label: 'Downloads', icon: Download, color: 'text-teal-400', action: () => stub('Downloads') },
    { label: 'Files', icon: Folder, color: 'text-amber-400', action: () => stub('File Manager') }
  ]

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5 flex-shrink-0">
        <span className="text-xs font-medium text-gray-300">Quick Actions</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-3 gap-2">
          {actions.map((action, i) => {
            const Icon = action.icon
            return (
              <motion.button
                key={action.label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.04 }}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={action.action}
                className="flex flex-col items-center gap-2 p-3 rounded-xl border border-white/5 bg-white/3 hover:bg-white/8 hover:border-blue-500/20 transition-all duration-200 group"
              >
                <div className={`w-8 h-8 rounded-lg bg-white/5 group-hover:bg-white/10 flex items-center justify-center transition-colors`}>
                  <Icon size={15} className={action.color} />
                </div>
                <span className="text-[10px] text-gray-400 group-hover:text-gray-200 text-center leading-tight transition-colors">
                  {action.label}
                </span>
              </motion.button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
