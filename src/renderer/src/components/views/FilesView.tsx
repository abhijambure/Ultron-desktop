import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FolderOpen, File, Search, ChevronRight, Home,
  HardDrive, Trash2, ExternalLink, ArrowLeft, AlertTriangle
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { useConfirmation } from '../../hooks/useConfirmation'

const BASE = 'http://127.0.0.1:8000'

interface FileEntry {
  name: string; path: string; is_dir: boolean; is_file: boolean
  size: number; modified: string; extension: string; error?: string
}

interface DirListing {
  path: string; parent: string; entries: FileEntry[]; count: number
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

const FILE_ICONS: Record<string, string> = {
  pdf: '📄', docx: '📝', doc: '📝', xlsx: '📊', xls: '📊',
  pptx: '📊', txt: '📃', md: '📃', py: '🐍', js: '🟨',
  ts: '🔷', tsx: '🔷', jsx: '🟨', json: '📋', png: '🖼️',
  jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', mp4: '🎬', mp3: '🎵',
  zip: '📦', rar: '📦', exe: '⚙️', msi: '⚙️',
}

export default function FilesView(): React.JSX.Element {
  const { addToast, backendStatus } = useAppStore()
  const { confirmDelete } = useConfirmation()
  const [listing, setListing] = useState<DirListing | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<FileEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [drives, setDrives] = useState<{ name: string; path: string; free_gb?: number; used_pct?: number }[]>([])

  const navigate = async (path: string): Promise<void> => {
    setLoading(true)
    setSearchResults(null)
    setSearch('')
    try {
      const r = await fetch(`${BASE}/files/list?path=${encodeURIComponent(path)}`)
      const data = await r.json()
      if (!r.ok) throw new Error(data.detail || 'Failed')
      setHistory((prev) => [...prev, path])
      setListing(data)
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Navigation failed', message: e instanceof Error ? e.message : 'Error' })
    } finally {
      setLoading(false)
    }
  }

  const goBack = (): void => {
    const prev = history[history.length - 2]
    if (prev) {
      setHistory((h) => h.slice(0, -1))
      navigate(prev)
    }
  }

  const doSearch = async (): Promise<void> => {
    if (!search.trim()) { setSearchResults(null); return }
    setLoading(true)
    try {
      const r = await fetch(`${BASE}/files/search?query=${encodeURIComponent(search)}&path=${encodeURIComponent(listing?.path || '~')}`)
      const data = await r.json()
      setSearchResults(data.results)
    } catch {
      addToast({ type: 'error', title: 'Search failed' })
    } finally {
      setLoading(false)
    }
  }

  const openFile = async (entry: FileEntry): Promise<void> => {
    if (entry.is_dir) { navigate(entry.path); return }
    await fetch(`${BASE}/files/open`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: entry.path }) })
    addToast({ type: 'success', title: `Opened ${entry.name}` })
  }

  const handleDelete = async (entry: FileEntry): Promise<void> => {
    const itemType = entry.is_dir ? 'folder' : 'file'
    const confirmed = await confirmDelete(entry.name, itemType)
    
    if (!confirmed) return
    
    const r = await fetch(`${BASE}/files/delete`, { 
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ path: entry.path, confirmed: true }) 
    })
    
    if (r.ok) {
      addToast({ type: 'success', title: 'Deleted', message: entry.name })
      if (listing) navigate(listing.path)
    } else {
      addToast({ type: 'error', title: 'Delete failed' })
    }
  }

  useEffect(() => {
    if (backendStatus !== 'online') return
    fetch(`${BASE}/files/drives`).then(r => r.json()).then(d => setDrives(d.drives || [])).catch(() => {})
    navigate('~')
  }, [backendStatus])

  const displayEntries = searchResults ?? listing?.entries ?? []

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-white/5 flex-shrink-0">
        <button onClick={goBack} disabled={history.length < 2} className="text-gray-500 hover:text-gray-200 disabled:opacity-30 transition-colors">
          <ArrowLeft size={15} />
        </button>
        <button onClick={() => navigate('~')} className="text-gray-500 hover:text-blue-400 transition-colors">
          <Home size={15} />
        </button>
        <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/5 rounded-lg px-3 py-1.5">
          <span className="text-[11px] text-gray-500 truncate">{listing?.path || '~'}</span>
        </div>
        <div className="flex items-center gap-2 bg-white/5 border border-white/5 rounded-lg px-3 py-1.5 w-48">
          <Search size={12} className="text-gray-500 flex-shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && doSearch()}
            placeholder="Search files..."
            className="flex-1 bg-transparent text-[11px] text-gray-300 placeholder-gray-600 outline-none"
          />
        </div>
      </div>

      {/* Drive bar */}
      {drives.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-1.5 border-b border-white/5 overflow-x-auto">
          {drives.map((d) => (
            <button key={d.path} onClick={() => navigate(d.path)}
              className="flex items-center gap-1.5 text-[11px] text-gray-400 hover:text-blue-400 bg-white/3 hover:bg-white/8 border border-white/5 rounded-lg px-2.5 py-1 transition-colors whitespace-nowrap">
              <HardDrive size={11} /> {d.name} {d.free_gb ? `(${d.free_gb}GB free)` : ''}
            </button>
          ))}
        </div>
      )}

      {/* File list */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {backendStatus !== 'online' ? (
          <div className="flex items-center justify-center h-full text-gray-600 text-sm">Backend offline</div>
        ) : loading ? (
          <div className="flex items-center justify-center h-full text-gray-600 text-sm">Loading...</div>
        ) : displayEntries.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-600 text-sm">Empty directory</div>
        ) : (
          <div className="grid grid-cols-1 gap-0.5">
            {displayEntries.map((entry) => {
              const icon = entry.is_dir ? '📁' : (FILE_ICONS[entry.extension?.replace('.', '')] ?? '📄')
              return (
                <motion.div
                  key={entry.path}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 group cursor-pointer transition-colors"
                  onClick={() => openFile(entry)}
                >
                  <span className="text-lg flex-shrink-0">{icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-200 truncate font-medium">{entry.name}</p>
                    <p className="text-[10px] text-gray-600">
                      {entry.is_file ? formatSize(entry.size) + ' · ' : ''}{entry.modified?.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={(e) => { e.stopPropagation(); openFile(entry) }} className="text-gray-600 hover:text-blue-400 transition-colors p-1">
                      <ExternalLink size={11} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(entry) }} className="text-gray-600 hover:text-red-400 transition-colors p-1">
                      <Trash2 size={11} />
                    </button>
                  </div>
                  {entry.is_dir && <ChevronRight size={12} className="text-gray-600 opacity-0 group-hover:opacity-100" />}
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
