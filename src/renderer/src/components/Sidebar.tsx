import { motion, AnimatePresence } from 'framer-motion'
import {
  MessageSquare, Mic, Zap, Globe, FolderOpen, FileText,
  Code2, Puzzle, Brain, Settings, ChevronLeft, ChevronRight
} from 'lucide-react'
import { useAppStore, type View } from '../store/useAppStore'

interface NavItem {
  id: View
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  badge?: string
}

const NAV_ITEMS: NavItem[] = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'automation', label: 'Automation', icon: Zap },
  { id: 'browser', label: 'Browser', icon: Globe },
  { id: 'files', label: 'Files', icon: FolderOpen },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'code', label: 'Code Assistant', icon: Code2 },
  { id: 'plugins', label: 'Plugins', icon: Puzzle, badge: '3' },
  { id: 'memory', label: 'Memory', icon: Brain },
]

export default function Sidebar(): React.JSX.Element {
  const { activeView, setActiveView, sidebarCollapsed, toggleSidebar } = useAppStore()

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 64 : 220 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="relative flex flex-col h-full bg-navy-900 border-r border-white/5 overflow-hidden flex-shrink-0"
    >
      {/* Logo area */}
      <div className="flex items-center h-14 px-4 border-b border-white/5 flex-shrink-0">
        <motion.div
          className="flex items-center gap-3 overflow-hidden"
          animate={{ opacity: 1 }}
        >
          {/* Icon mark */}
          <div className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-500/40 flex items-center justify-center flex-shrink-0 glow-blue-sm">
            <span className="text-blue-400 font-black text-xs">U</span>
          </div>
          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.span
                className="text-white font-bold text-sm tracking-widest whitespace-nowrap"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2 }}
              >
                ULTRON
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-3 flex flex-col gap-0.5 px-2 overflow-y-auto overflow-x-hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id
          const Icon = item.icon
          return (
            <motion.button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              whileHover={{ x: sidebarCollapsed ? 0 : 2 }}
              whileTap={{ scale: 0.97 }}
              className={`
                relative flex items-center gap-3 rounded-lg px-2.5 py-2.5 w-full text-left transition-colors duration-150
                ${isActive
                  ? 'bg-blue-500/15 text-blue-400'
                  : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}
              `}
            >
              {/* Active indicator */}
              {isActive && (
                <motion.div
                  layoutId="activeIndicator"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full bg-blue-400"
                />
              )}

              <Icon size={16} className="flex-shrink-0" />

              <AnimatePresence>
                {!sidebarCollapsed && (
                  <motion.span
                    className="text-xs font-medium whitespace-nowrap flex-1"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.15 }}
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>

              {/* Badge */}
              {item.badge && !sidebarCollapsed && (
                <span className="ml-auto text-[10px] bg-blue-500/30 text-blue-300 rounded-full px-1.5 py-0.5 font-medium">
                  {item.badge}
                </span>
              )}

              {/* Tooltip for collapsed */}
              {sidebarCollapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-navy-800 border border-white/10 rounded-md text-xs text-white whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 z-50 shadow-lg">
                  {item.label}
                </div>
              )}
            </motion.button>
          )
        })}
      </nav>

      {/* Settings at bottom */}
      <div className="px-2 py-2 border-t border-white/5">
        <motion.button
          onClick={() => setActiveView('settings')}
          whileHover={{ x: sidebarCollapsed ? 0 : 2 }}
          whileTap={{ scale: 0.97 }}
          className={`
            flex items-center gap-3 rounded-lg px-2.5 py-2.5 w-full transition-colors duration-150
            ${activeView === 'settings' ? 'bg-blue-500/15 text-blue-400' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}
          `}
        >
          <Settings size={16} className="flex-shrink-0" />
          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.span
                className="text-xs font-medium"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
              >
                Settings
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {/* Collapse toggle */}
      <motion.button
        onClick={toggleSidebar}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="absolute -right-3 top-16 w-6 h-6 rounded-full bg-navy-800 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:border-blue-500/50 z-10 shadow-lg transition-colors"
      >
        {sidebarCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </motion.button>
    </motion.aside>
  )
}
