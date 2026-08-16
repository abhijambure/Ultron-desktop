import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Mic, Bell, X, Command } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

export default function Header(): React.JSX.Element {
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchVal, setSearchVal] = useState('')
  const { backendStatus, addToast, setActiveView, activeView, isListening, voiceActive } = useAppStore()

  const statusDot =
    backendStatus === 'online' ? 'bg-green-400 shadow-[0_0_6px_#4ade80]'
    : backendStatus === 'offline' ? 'bg-red-400'
    : 'bg-yellow-400 animate-pulse'

  const handleClose    = (): void => window.electron?.ipcRenderer.send('window-close')
  const handleMinimize = (): void => window.electron?.ipcRenderer.send('window-minimize')
  const handleMaximize = (): void => window.electron?.ipcRenderer.send('window-maximize')

  const handleVoice = (): void => {
    setActiveView('voice')
  }

  return (
    <header className="flex items-center h-14 px-4 gap-3 border-b border-white/5 bg-navy-900/80 backdrop-blur-sm flex-shrink-0 drag-region">
      {/* Backend status */}
      <div className="flex items-center gap-1.5 no-drag">
        <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} />
        <span className="text-[10px] text-gray-500 uppercase tracking-wider hidden sm:block">
          {backendStatus === 'online' ? 'Connected' : backendStatus === 'offline' ? 'Offline' : 'Connecting'}
        </span>
      </div>

      {/* Search */}
      <motion.div
        className="flex-1 max-w-sm mx-auto no-drag"
        animate={{ scale: searchFocused ? 1.01 : 1 }}
        transition={{ duration: 0.15 }}
      >
        <div className={`flex items-center gap-2 h-8 px-3 rounded-lg border transition-colors duration-200 ${
          searchFocused
            ? 'bg-navy-800 border-blue-500/50 shadow-[0_0_12px_rgba(59,130,246,0.15)]'
            : 'bg-white/5 border-white/5 hover:border-white/10'
        }`}>
          <Search size={12} className="text-gray-500 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search or ask anything... (Ctrl+K)"
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            className="flex-1 bg-transparent text-xs text-gray-300 placeholder-gray-600 outline-none"
          />
          {searchVal && (
            <button onClick={() => setSearchVal('')} className="text-gray-600 hover:text-gray-400 transition-colors">
              <X size={10} />
            </button>
          )}
          <kbd className="hidden sm:flex items-center gap-0.5 text-[9px] text-gray-600 border border-gray-700 rounded px-1 py-0.5">
            <Command size={8} />K
          </kbd>
        </div>
      </motion.div>

      {/* Right actions */}
      <div className="flex items-center gap-1 ml-auto no-drag">
        {/* Voice button — navigates to Voice view, pulses when listening */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleVoice}
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
            activeView === 'voice' || isListening
              ? 'bg-blue-500/30 text-blue-400 border border-blue-500/50'
              : 'bg-white/5 hover:bg-blue-500/20 hover:text-blue-400 text-gray-400'
          }`}
        >
          <Mic size={13} />
          {isListening && (
            <motion.span
              className="absolute inset-0 rounded-lg border border-blue-400"
              animate={{ scale: [1, 1.4, 1], opacity: [0.8, 0, 0.8] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
          )}
        </motion.button>

        {/* Notifications */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => addToast({ type: 'info', title: 'No new notifications' })}
          className="relative w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-gray-200 transition-colors"
        >
          <Bell size={13} />
        </motion.button>
      </div>

      {/* Window controls (macOS-style) */}
      <div className="flex items-center gap-1 ml-2 no-drag">
        <button onClick={handleMinimize} className="w-3 h-3 rounded-full bg-yellow-500/80 hover:bg-yellow-400 transition-colors" />
        <button onClick={handleMaximize} className="w-3 h-3 rounded-full bg-green-500/80 hover:bg-green-400 transition-colors" />
        <button onClick={handleClose}    className="w-3 h-3 rounded-full bg-red-500/80   hover:bg-red-400   transition-colors" />
      </div>
    </header>
  )
}
