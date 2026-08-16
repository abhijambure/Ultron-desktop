import { useState } from 'react'
import { motion } from 'framer-motion'
import { Puzzle, Download, Trash2, ToggleLeft, ToggleRight, Star, Shield, AlertCircle } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'

interface Plugin {
  id: string; name: string; description: string; version: string
  author: string; icon: string; installed: boolean; enabled: boolean
  category: string; rating: number; permissions: string[]
}

const REGISTRY: Plugin[] = [
  { id: 'weather', name: 'Weather', description: 'Get real-time weather for any location', version: '1.2.0', author: 'Ultron Team', icon: '🌤️', installed: false, enabled: false, category: 'Utilities', rating: 4.8, permissions: ['network'] },
  { id: 'calculator', name: 'Calculator', description: 'Advanced math and unit conversions', version: '2.0.1', author: 'Ultron Team', icon: '🧮', installed: true, enabled: true, category: 'Utilities', rating: 4.9, permissions: [] },
  { id: 'notes', name: 'Quick Notes', description: 'Sticky notes and reminders', version: '1.0.3', author: 'Community', icon: '📝', installed: true, enabled: false, category: 'Productivity', rating: 4.5, permissions: ['filesystem'] },
  { id: 'github', name: 'GitHub', description: 'Search repos, PRs, and issues', version: '1.1.0', author: 'Ultron Team', icon: '💻', installed: false, enabled: false, category: 'Developer', rating: 4.7, permissions: ['network'] },
  { id: 'calendar', name: 'Calendar', description: 'View and manage calendar events', version: '0.9.0', author: 'Community', icon: '📅', installed: false, enabled: false, category: 'Productivity', rating: 4.2, permissions: ['calendar'] },
  { id: 'translator', name: 'Translator', description: 'Translate text between 100+ languages', version: '1.3.2', author: 'Community', icon: '🌐', installed: false, enabled: false, category: 'Utilities', rating: 4.6, permissions: ['network'] },
  { id: 'screenshot', name: 'Screenshot+', description: 'Annotate and share screenshots', version: '1.0.0', author: 'Ultron Team', icon: '📸', installed: true, enabled: true, category: 'System', rating: 4.4, permissions: ['screen', 'filesystem'] },
  { id: 'spotify', name: 'Spotify', description: 'Control Spotify playback', version: '1.0.0', author: 'Community', icon: '🎵', installed: false, enabled: false, category: 'Media', rating: 4.3, permissions: ['network'] },
]

export default function PluginsView(): React.JSX.Element {
  const { addToast } = useAppStore()
  const [plugins, setPlugins] = useState<Plugin[]>(REGISTRY)
  const [filter, setFilter] = useState('All')

  const categories = ['All', ...new Set(REGISTRY.map(p => p.category))]

  const toggle = (id: string, field: 'installed' | 'enabled'): void => {
    setPlugins(prev => prev.map(p => {
      if (p.id !== id) return p
      if (field === 'installed') {
        const newVal = !p.installed
        addToast({ type: newVal ? 'success' : 'info', title: newVal ? `${p.name} installed` : `${p.name} removed` })
        return { ...p, installed: newVal, enabled: newVal ? p.enabled : false }
      }
      if (!p.installed) { addToast({ type: 'warning', title: 'Install first' }); return p }
      addToast({ type: 'info', title: p.enabled ? `${p.name} disabled` : `${p.name} enabled` })
      return { ...p, enabled: !p.enabled }
    }))
  }

  const displayed = plugins.filter(p => filter === 'All' || p.category === filter)

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-3 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Puzzle size={14} className="text-blue-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">Plugin Marketplace</h2>
            <p className="text-[11px] text-gray-500">{plugins.filter(p => p.installed).length} installed · {plugins.filter(p => p.enabled).length} enabled</p>
          </div>
        </div>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 px-6 py-2 border-b border-white/5 overflow-x-auto">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`text-[11px] px-3 py-1 rounded-full whitespace-nowrap transition-colors ${
              filter === cat ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' : 'text-gray-500 hover:text-gray-300 border border-transparent'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="grid grid-cols-2 gap-3">
          {displayed.map((plugin, i) => (
            <motion.div
              key={plugin.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className={`glass rounded-xl p-4 flex flex-col gap-3 border transition-colors ${
                plugin.enabled ? 'border-blue-500/20' : 'border-white/5'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="text-2xl flex-shrink-0">{plugin.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">{plugin.name}</span>
                    <span className="text-[9px] text-gray-600 font-mono">v{plugin.version}</span>
                    {plugin.enabled && <div className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_4px_#4ade80]" />}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-tight">{plugin.description}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[9px] text-yellow-400">{'★'.repeat(Math.round(plugin.rating))} {plugin.rating}</span>
                    <span className="text-[9px] text-gray-700">by {plugin.author}</span>
                  </div>
                </div>
              </div>

              {/* Permissions */}
              {plugin.permissions.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  <Shield size={9} className="text-gray-600" />
                  {plugin.permissions.map(p => (
                    <span key={p} className="text-[9px] text-gray-600 bg-white/5 px-1.5 py-0.5 rounded">{p}</span>
                  ))}
                </div>
              )}

              {/* Controls */}
              <div className="flex items-center gap-2">
                {plugin.installed ? (
                  <>
                    <button
                      onClick={() => toggle(plugin.id, 'enabled')}
                      className={`flex items-center gap-1.5 flex-1 py-1.5 rounded-lg text-[11px] transition-colors ${
                        plugin.enabled ? 'bg-blue-500/20 text-blue-300' : 'bg-white/5 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {plugin.enabled ? <ToggleRight size={13} /> : <ToggleLeft size={13} />}
                      {plugin.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button onClick={() => toggle(plugin.id, 'installed')} className="text-gray-600 hover:text-red-400 transition-colors p-1">
                      <Trash2 size={13} />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => toggle(plugin.id, 'installed')}
                    className="flex items-center gap-1.5 flex-1 py-1.5 rounded-lg text-[11px] bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                  >
                    <Download size={12} /> Install
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}
