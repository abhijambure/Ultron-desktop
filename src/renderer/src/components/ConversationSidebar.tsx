import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, MessageSquare, Pencil, Trash2, Check, X } from 'lucide-react'
import { useAppStore, type Conversation } from '../store/useAppStore'
import { listConversations, renameConversation, deleteConversation } from '../lib/api'
import { formatDistanceToNow } from 'date-fns'

// ── Single conversation row ───────────────────────────────────────────────────

function ConversationItem({
  conv,
  isActive,
  onSelect,
  onRename,
  onDelete,
}: {
  conv: Conversation
  isActive: boolean
  onSelect: () => void
  onRename: (title: string) => void
  onDelete: () => void
}): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(conv.title)

  const commitRename = (): void => {
    const t = draft.trim()
    if (t && t !== conv.title) onRename(t)
    setEditing(false)
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      className={`group relative flex items-start gap-2 px-2 py-2 rounded-lg cursor-pointer transition-colors ${
        isActive ? 'bg-blue-500/15 border border-blue-500/20' : 'hover:bg-white/5 border border-transparent'
      }`}
      onClick={() => !editing && onSelect()}
    >
      <MessageSquare
        size={12}
        className={`mt-0.5 flex-shrink-0 ${isActive ? 'text-blue-400' : 'text-gray-600'}`}
      />

      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              if (e.key === 'Escape') setEditing(false)
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-navy-800 border border-blue-500/40 rounded text-[11px] text-white px-1.5 py-0.5 outline-none"
          />
        ) : (
          <p className={`text-[11px] font-medium truncate ${isActive ? 'text-blue-300' : 'text-gray-300'}`}>
            {conv.title}
          </p>
        )}
        <p className="text-[10px] text-gray-600 mt-0.5">
          {conv.message_count} msgs ·{' '}
          {formatDistanceToNow(new Date(conv.updated_at), { addSuffix: true })}
        </p>
      </div>

      {editing ? (
        <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <button onClick={commitRename} className="text-green-400 hover:text-green-300 transition-colors">
            <Check size={11} />
          </button>
          <button onClick={() => setEditing(false)} className="text-gray-500 hover:text-gray-300 transition-colors">
            <X size={11} />
          </button>
        </div>
      ) : (
        <div
          className="flex gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => { setDraft(conv.title); setEditing(true) }}
            className="text-gray-600 hover:text-gray-300 transition-colors"
          >
            <Pencil size={11} />
          </button>
          <button onClick={onDelete} className="text-gray-600 hover:text-red-400 transition-colors">
            <Trash2 size={11} />
          </button>
        </div>
      )}
    </motion.div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ConversationSidebar(): React.JSX.Element {
  const {
    conversations, setConversations, updateConversation, removeConversation,
    currentConversationId, setCurrentConversationId,
    clearMessages, backendStatus, addToast,
  } = useAppStore()

  useEffect(() => {
    if (backendStatus !== 'online') return
    listConversations()
      .then((data) => setConversations(data))
      .catch(() => {/* ignore */})
  }, [backendStatus])

  const handleNew = (): void => {
    clearMessages()
    setCurrentConversationId(null)
  }

  const handleSelect = async (conv: Conversation): Promise<void> => {
    if (conv.id === currentConversationId) return
    try {
      const res = await fetch(`http://127.0.0.1:8000/conversations/${conv.id}`)
      const detail = await res.json()
      setCurrentConversationId(conv.id)

      // Reconstruct messages in Zustand format
      const msgs = (detail.messages ?? []).map((m: {
        id: number; role: string; content: string
        model: string | null; tokens_used: number; created_at: string
      }) => ({
        id: `loaded_${m.id}`,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        timestamp: new Date(m.created_at),
        model: m.model ?? undefined,
        tokens: m.tokens_used ?? 0,
      }))

      useAppStore.setState({ messages: msgs })
    } catch {
      addToast({ type: 'error', title: 'Failed to load conversation' })
    }
  }

  const handleRename = async (id: number, title: string): Promise<void> => {
    try {
      const updated = await renameConversation(id, title)
      updateConversation(id, { title: updated.title })
    } catch {
      addToast({ type: 'error', title: 'Rename failed' })
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    try {
      await deleteConversation(id)
      removeConversation(id)
      addToast({ type: 'success', title: 'Conversation deleted' })
    } catch {
      addToast({ type: 'error', title: 'Delete failed' })
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5 flex-shrink-0">
        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">History</span>
        <button
          onClick={handleNew}
          className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-blue-400 transition-colors"
        >
          <Plus size={12} />
          New
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
        {backendStatus !== 'online' ? (
          <p className="text-[11px] text-gray-600 text-center mt-6 px-2">Backend offline</p>
        ) : conversations.length === 0 ? (
          <p className="text-[11px] text-gray-600 text-center mt-6 px-2">No conversations yet</p>
        ) : (
          <AnimatePresence mode="popLayout">
            {conversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conv={conv}
                isActive={conv.id === currentConversationId}
                onSelect={() => handleSelect(conv)}
                onRename={(title) => handleRename(conv.id, title)}
                onDelete={() => handleDelete(conv.id)}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}
