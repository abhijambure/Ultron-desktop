import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Brain, MessageSquare, Trash2, Search, RefreshCw, Plus } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { listConversations, clearAllConversations, listMemories, addMemory, deleteMemory, type MemoryEntry } from '../../lib/api'
import { formatDistanceToNow } from 'date-fns'

export default function MemoryView(): React.JSX.Element {
  const { backendStatus, addToast, setConversations, conversations } = useAppStore()
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState({ total: 0, messages: 0, models: {} as Record<string,number> })
  const [memories, setMemories] = useState<MemoryEntry[]>([])
  const [memoryKey, setMemoryKey] = useState('')
  const [memoryValue, setMemoryValue] = useState('')

  const load = async (): Promise<void> => {
    if (backendStatus !== 'online') return
    setLoading(true)
    try {
      const [data, memoryData] = await Promise.all([listConversations(), listMemories()])
      setConversations(data)
      setMemories(memoryData.memories || [])
      const totalMsg = data.reduce((s, c) => s + c.message_count, 0)
      const modelCounts: Record<string, number> = {}
      data.forEach(c => { modelCounts[c.model] = (modelCounts[c.model] || 0) + 1 })
      setStats({ total: data.length, messages: totalMsg, models: modelCounts })
    } catch {
      addToast({ type: 'error', title: 'Failed to load memory' })
    } finally {
      setLoading(false)
    }
  }

  const doClear = async (): Promise<void> => {
    if (!confirm('Delete all conversations? This cannot be undone.')) return
    try {
      await clearAllConversations()
      setConversations([])
      setStats({ total: 0, messages: 0, models: {} })
      addToast({ type: 'success', title: 'Memory cleared' })
    } catch {
      addToast({ type: 'error', title: 'Clear failed' })
    }
  }

  useEffect(() => { load() }, [backendStatus])

  const saveMemory = async (): Promise<void> => {
    if (!memoryKey.trim() || !memoryValue.trim()) return
    try {
      await addMemory(memoryKey.trim(), memoryValue.trim())
      setMemoryKey('')
      setMemoryValue('')
      await load()
      addToast({ type: 'success', title: 'Memory saved' })
    } catch {
      addToast({ type: 'error', title: 'Failed to save memory' })
    }
  }

  const removeMemory = async (key: string): Promise<void> => {
    try {
      await deleteMemory(key)
      setMemories((items) => items.filter((item) => item.key !== key))
      addToast({ type: 'success', title: 'Memory deleted' })
    } catch {
      addToast({ type: 'error', title: 'Delete failed' })
    }
  }

  const filtered = conversations.filter(c =>
    c.title.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-3 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Brain size={14} className="text-blue-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">Memory</h2>
            <p className="text-[11px] text-gray-500">Persistent conversation history</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="text-gray-500 hover:text-blue-400 transition-colors p-1">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          {conversations.length > 0 && (
            <button onClick={doClear} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-400 transition-colors">
              <Trash2 size={12} /> Clear All
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Stats sidebar */}
        <div className="w-52 flex-shrink-0 border-r border-white/5 p-4 flex flex-col gap-3">
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-3xl font-bold text-white">{stats.total}</div>
            <div className="text-[10px] text-gray-500">Conversations</div>
          </div>
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-3xl font-bold text-blue-400">{stats.messages}</div>
            <div className="text-[10px] text-gray-500">Messages</div>
          </div>
          {Object.entries(stats.models).map(([model, count]) => (
            <div key={model} className="glass rounded-xl p-3">
              <div className="text-[10px] text-gray-500 mb-1">Model</div>
              <div className="text-xs text-gray-300 truncate">{model.replace('llama-', 'L').replace('-versatile','')}</div>
              <div className="text-[10px] text-blue-400">{count} chats</div>
            </div>
          ))}

          <div className="glass rounded-xl p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Preferences</span>
              <span className="text-[10px] text-blue-400">{memories.length}</span>
            </div>
            <input
              value={memoryKey}
              onChange={(e) => setMemoryKey(e.target.value)}
              placeholder="key"
              className="bg-navy-800 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-gray-200 outline-none focus:border-blue-500/60"
            />
            <textarea
              value={memoryValue}
              onChange={(e) => setMemoryValue(e.target.value)}
              placeholder="value"
              rows={2}
              className="bg-navy-800 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-gray-200 outline-none resize-none focus:border-blue-500/60"
            />
            <button
              onClick={saveMemory}
              disabled={!memoryKey.trim() || !memoryValue.trim() || backendStatus !== 'online'}
              className="flex items-center justify-center gap-1.5 text-[11px] bg-blue-500 hover:bg-blue-400 disabled:bg-white/5 disabled:text-gray-600 text-white rounded-lg px-2 py-1.5 transition-colors"
            >
              <Plus size={11} /> Add
            </button>
            <div className="max-h-52 overflow-y-auto flex flex-col gap-1.5 pt-1">
              {memories.length === 0 ? (
                <p className="text-[10px] text-gray-600 text-center py-2">No saved preferences</p>
              ) : memories.map((item) => (
                <div key={item.key} className="border border-white/5 rounded-lg p-2 bg-white/[0.03]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-gray-200 font-medium truncate">{item.key}</p>
                      <p className="text-[10px] text-gray-500 break-words">{item.value}</p>
                    </div>
                    <button onClick={() => removeMemory(item.key)} className="text-gray-600 hover:text-red-400 flex-shrink-0">
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Conversation list */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-white/5">
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 rounded-lg px-3 py-1.5">
              <Search size={12} className="text-gray-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="flex-1 bg-transparent text-xs text-gray-300 placeholder-gray-600 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-2">
            {backendStatus !== 'online' ? (
              <p className="text-gray-600 text-sm text-center mt-8">Backend offline</p>
            ) : filtered.length === 0 ? (
              <p className="text-gray-600 text-sm text-center mt-8">{search ? 'No matches' : 'No conversations yet'}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {filtered.map((conv, i) => (
                  <motion.div
                    key={conv.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="glass rounded-xl p-3 hover:border-blue-500/20 transition-all cursor-default"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <MessageSquare size={12} className="text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-gray-200 truncate">{conv.title}</p>
                          <p className="text-[10px] text-gray-600">
                            {conv.message_count} messages · {formatDistanceToNow(new Date(conv.updated_at), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-[9px] text-blue-400/60 bg-blue-500/10 px-1.5 py-0.5 rounded">
                          {conv.model.split('-')[0]}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
