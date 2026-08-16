/**
 * BrowserView - Comprehensive Browser Automation Interface
 * 
 * Features:
 * - URL navigation with back/forward/refresh
 * - Search (Google, YouTube, GitHub)
 * - Page reading and AI summarization
 * - Screenshot capture (viewport & full-page)
 * - Form filling with confirmation
 * - Screenshot gallery
 * - Browser status monitoring
 */

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Globe, Search, ArrowLeft, ArrowRight, RotateCw, Camera, BookOpen,
  Download, X, ExternalLink, Sparkles, Image as ImageIcon, Trash2,
  CheckCircle, AlertCircle, Loader2, Play, Youtube, Github, Zap,
  FileText, Eye, Copy, Maximize2, ChevronDown, ChevronUp, Edit3
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { useConfirmation } from '../../hooks/useConfirmation'

const BASE = 'http://127.0.0.1:8000'

// ── Types ─────────────────────────────────────────────────────────────────────

interface SearchResult {
  title: string
  url: string
  description?: string
}

interface Screenshot {
  id: string
  url: string
  image: string
  timestamp: number
  fullPage: boolean
}

interface PageContent {
  title: string
  url: string
  content: string
  summary?: string
}

interface BrowserStatus {
  available: boolean
  initialized: boolean
  message: string
}

export default function BrowserView(): React.JSX.Element {
  const { addToast, backendStatus } = useAppStore()
  const { confirm } = useConfirmation()

  // ── State ─────────────────────────────────────────────────────────────────
  const [url, setUrl] = useState('')
  const [currentUrl, setCurrentUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [browserStatus, setBrowserStatus] = useState<BrowserStatus | null>(null)
  
  // Search
  const [searchQuery, setSearchQuery] = useState('')
  const [searchEngine, setSearchEngine] = useState<'google' | 'youtube' | 'github'>('google')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  
  // Page content
  const [pageContent, setPageContent] = useState<PageContent | null>(null)
  const [showContent, setShowContent] = useState(false)
  
  // Screenshots
  const [screenshots, setScreenshots] = useState<Screenshot[]>([])
  const [showScreenshots, setShowScreenshots] = useState(false)
  const [selectedScreenshot, setSelectedScreenshot] = useState<Screenshot | null>(null)
  
  // Form filling
  const [showFormFiller, setShowFormFiller] = useState(false)
  const [formFields, setFormFields] = useState<Array<{ selector: string; value: string }>>([
    { selector: '', value: '' }
  ])

  // ── Browser Status Check ──────────────────────────────────────────────────
  useEffect(() => {
    if (backendStatus === 'online') {
      checkBrowserStatus()
    }
  }, [backendStatus])

  const checkBrowserStatus = async (): Promise<void> => {
    try {
      const r = await fetch(`${BASE}/browser/status`)
      const data = await r.json()
      setBrowserStatus(data)
    } catch (e) {
      console.error('Failed to check browser status:', e)
    }
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  const openUrl = async (targetUrl?: string): Promise<void> => {
    const urlToOpen = targetUrl || url
    if (!urlToOpen) return

    setLoading(true)
    setShowSearchResults(false)
    try {
      const r = await fetch(`${BASE}/browser/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToOpen, wait_for_load: true }),
      })
      const data = await r.json()
      
      if (data.success) {
        setCurrentUrl(data.url)
        setUrl(data.url)
        addToast({ type: 'success', title: 'Page opened', message: data.title })
      } else {
        addToast({ type: 'error', title: 'Failed to open URL', message: data.error })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Navigation error', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  const goBack = async (): Promise<void> => {
    setLoading(true)
    try {
      const r = await fetch(`${BASE}/browser/back`, { method: 'POST' })
      const data = await r.json()
      if (data.success) {
        setCurrentUrl(data.url)
        setUrl(data.url)
        addToast({ type: 'success', title: 'Navigated back' })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Navigation failed', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  const goForward = async (): Promise<void> => {
    setLoading(true)
    try {
      const r = await fetch(`${BASE}/browser/forward`, { method: 'POST' })
      const data = await r.json()
      if (data.success) {
        setCurrentUrl(data.url)
        setUrl(data.url)
        addToast({ type: 'success', title: 'Navigated forward' })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Navigation failed', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  // ── Search ────────────────────────────────────────────────────────────────
  const performSearch = async (): Promise<void> => {
    if (!searchQuery.trim()) return

    setLoading(true)
    setShowSearchResults(true)
    try {
      const r = await fetch(`${BASE}/browser/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery, engine: searchEngine }),
      })
      const data = await r.json()
      
      if (data.success) {
        setSearchResults(data.results || [])
        addToast({ type: 'success', title: 'Search complete', message: `Found ${data.count} results` })
      } else {
        addToast({ type: 'error', title: 'Search failed', message: data.error })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Search error', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  // ── Page Reading ──────────────────────────────────────────────────────────
  const readPage = async (): Promise<void> => {
    setLoading(true)
    try {
      const r = await fetch(`${BASE}/browser/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: null, max_length: 5000 }),
      })
      const data = await r.json()
      
      if (data.success) {
        setPageContent(data)
        setShowContent(true)
        addToast({ type: 'success', title: 'Page read', message: `${data.length} characters` })
      } else {
        addToast({ type: 'error', title: 'Failed to read page', message: data.error })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Read error', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  const summarizePage = async (): Promise<void> => {
    setLoading(true)
    try {
      const r = await fetch(`${BASE}/browser/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: null }),
      })
      const data = await r.json()
      
      if (data.success) {
        setPageContent({ ...data, content: data.content || '' })
        setShowContent(true)
        addToast({ type: 'success', title: 'Page summarized', message: 'AI summary ready' })
      } else {
        addToast({ type: 'error', title: 'Failed to summarize', message: data.error })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Summarize error', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  // ── Screenshots ───────────────────────────────────────────────────────────
  const takeScreenshot = async (fullPage = false): Promise<void> => {
    setLoading(true)
    try {
      const r = await fetch(`${BASE}/browser/screenshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: null, full_page: fullPage }),
      })
      const data = await r.json()
      
      if (data.success) {
        const screenshot: Screenshot = {
          id: Date.now().toString(),
          url: data.url || currentUrl || 'unknown',
          image: data.image,
          timestamp: Date.now(),
          fullPage,
        }
        setScreenshots(prev => [screenshot, ...prev])
        setShowScreenshots(true)
        addToast({ type: 'success', title: 'Screenshot captured', message: fullPage ? 'Full page' : 'Viewport' })
      } else {
        addToast({ type: 'error', title: 'Screenshot failed', message: data.error })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Screenshot error', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  const downloadScreenshot = (screenshot: Screenshot): void => {
    const link = document.createElement('a')
    link.href = `data:image/png;base64,${screenshot.image}`
    link.download = `ultron-screenshot-${screenshot.id}.png`
    link.click()
    addToast({ type: 'success', title: 'Screenshot downloaded' })
  }

  const deleteScreenshot = (id: string): void => {
    setScreenshots(prev => prev.filter(s => s.id !== id))
    if (selectedScreenshot?.id === id) {
      setSelectedScreenshot(null)
    }
    addToast({ type: 'success', title: 'Screenshot deleted' })
  }

  // ── Form Filling ──────────────────────────────────────────────────────────
  const fillForm = async (): Promise<void> => {
    const validFields = formFields.filter(f => f.selector && f.value)
    
    if (validFields.length === 0) {
      addToast({ type: 'error', title: 'No fields to fill' })
      return
    }

    // Confirmation
    const confirmed = await confirm({
      id: crypto.randomUUID(),
      category: 'automation',
      level: 'warning',
      title: 'Fill Form Fields',
      message: `Fill ${validFields.length} form field(s) on current page?`,
      details: validFields.map(f => `${f.selector} = ${f.value}`).join('\n'),
      impact: 'This will automatically enter data into form fields.',
      requestedAt: new Date(),
    })

    if (!confirmed) return

    setLoading(true)
    try {
      const fieldsObj = Object.fromEntries(validFields.map(f => [f.selector, f.value]))
      
      const r = await fetch(`${BASE}/browser/fill-form`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsObj, submit: false, confirmed: true }),
      })
      const data = await r.json()
      
      if (data.success) {
        addToast({ type: 'success', title: 'Form filled', message: `${data.count} fields filled` })
        setShowFormFiller(false)
      } else {
        addToast({ type: 'error', title: 'Form fill failed', message: data.error })
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Form fill error', message: e instanceof Error ? e.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  const addFormField = (): void => {
    setFormFields(prev => [...prev, { selector: '', value: '' }])
  }

  const removeFormField = (index: number): void => {
    setFormFields(prev => prev.filter((_, i) => i !== index))
  }

  const updateFormField = (index: number, field: 'selector' | 'value', value: string): void => {
    setFormFields(prev => prev.map((f, i) => i === index ? { ...f, [field]: value } : f))
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const isAvailable = browserStatus?.available && backendStatus === 'online'

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-3 border-b border-white/5 flex-shrink-0">
        <h2 className="text-sm font-semibold text-white">Browser Automation</h2>
        <p className="text-[11px] text-gray-500">
          {isAvailable ? 'Navigate, search, read, and automate web tasks' : 'Playwright not available'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
        {/* Status Banner */}
        {!isAvailable && (
          <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-300 text-xs">
            <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Browser Automation Unavailable</p>
              <p className="text-orange-400/60 mt-0.5">
                {browserStatus?.message || 'Install playwright: pip install playwright && playwright install chromium'}
              </p>
            </div>
          </div>
        )}

        {/* Navigation Bar */}
        <div className="flex gap-2">
          <button
            onClick={goBack}
            disabled={!currentUrl || loading}
            className="p-2.5 rounded-xl glass hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            <ArrowLeft size={14} className="text-gray-400" />
          </button>
          <button
            onClick={goForward}
            disabled={!currentUrl || loading}
            className="p-2.5 rounded-xl glass hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            <ArrowRight size={14} className="text-gray-400" />
          </button>
          <button
            onClick={() => openUrl()}
            disabled={!currentUrl || loading}
            className="p-2.5 rounded-xl glass hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            <RotateCw size={14} className="text-gray-400" />
          </button>

          <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-4 py-2 focus-within:border-blue-500/50 transition-colors">
            <Globe size={13} className="text-gray-500 flex-shrink-0" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && openUrl()}
              placeholder="Enter URL..."
              disabled={!isAvailable || loading}
              className="flex-1 bg-transparent text-xs text-gray-200 placeholder-gray-600 outline-none"
            />
            {loading && <Loader2 size={13} className="text-blue-400 animate-spin" />}
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => openUrl()}
            disabled={!url || !isAvailable || loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-medium disabled:opacity-50 transition-all"
          >
            <Play size={12} />
            Go
          </motion.button>
        </div>

        {/* Current URL Display */}
        {currentUrl && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl glass text-xs text-gray-400">
            <CheckCircle size={12} className="text-green-400 flex-shrink-0" />
            <span className="flex-1 truncate">{currentUrl}</span>
          </div>
        )}

        {/* Action Toolbar */}
        <div className="flex gap-2 flex-wrap">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={readPage}
            disabled={!currentUrl || !isAvailable || loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl glass hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30 transition-colors"
          >
            <BookOpen size={12} />
            Read Page
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={summarizePage}
            disabled={!currentUrl || !isAvailable || loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl glass hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30 transition-colors"
          >
            <Sparkles size={12} />
            Summarize
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => takeScreenshot(false)}
            disabled={!currentUrl || !isAvailable || loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl glass hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30 transition-colors"
          >
            <Camera size={12} />
            Screenshot
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => takeScreenshot(true)}
            disabled={!currentUrl || !isAvailable || loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl glass hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30 transition-colors"
          >
            <Maximize2 size={12} />
            Full Page
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowFormFiller(!showFormFiller)}
            disabled={!currentUrl || !isAvailable || loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl glass hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30 transition-colors"
          >
            <Edit3 size={12} />
            Fill Form
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowScreenshots(!showScreenshots)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl glass hover:bg-white/10 text-xs text-gray-300 transition-colors ml-auto"
          >
            <ImageIcon size={12} />
            Screenshots ({screenshots.length})
          </motion.button>
        </div>

        {/* Search Panel */}
        <div className="glass rounded-xl p-4">
          <div className="flex items-center gap-3 mb-3">
            <Search size={14} className="text-gray-500" />
            <h3 className="text-xs font-semibold text-white">Web Search</h3>
          </div>

          <div className="flex gap-2 mb-3">
            {(['google', 'youtube', 'github'] as const).map((engine) => (
              <button
                key={engine}
                onClick={() => setSearchEngine(engine)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  searchEngine === engine
                    ? 'bg-blue-500 text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                {engine === 'google' && '🔍'}
                {engine === 'youtube' && <Youtube size={11} />}
                {engine === 'github' && <Github size={11} />}
                {engine.charAt(0).toUpperCase() + engine.slice(1)}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && performSearch()}
              placeholder={`Search ${searchEngine}...`}
              disabled={!isAvailable || loading}
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 outline-none focus:border-blue-500/50 transition-colors"
            />
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={performSearch}
              disabled={!searchQuery || !isAvailable || loading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs font-medium disabled:opacity-50 transition-all"
            >
              <Zap size={12} />
              Search
            </motion.button>
          </div>

          {/* Search Results */}
          <AnimatePresence>
            {showSearchResults && searchResults.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-3"
              >
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {searchResults.map((result, i) => (
                    <motion.button
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => openUrl(result.url)}
                      className="w-full text-left p-3 rounded-lg glass hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-start gap-2">
                        <ExternalLink size={11} className="text-blue-400 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-200 font-medium truncate">{result.title}</p>
                          <p className="text-[10px] text-gray-500 truncate mt-0.5">{result.url}</p>
                          {result.description && (
                            <p className="text-[10px] text-gray-600 line-clamp-2 mt-1">{result.description}</p>
                          )}
                        </div>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Page Content Display */}
        <AnimatePresence>
          {showContent && pageContent && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="glass rounded-xl p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FileText size={14} className="text-gray-500" />
                  <h3 className="text-xs font-semibold text-white">Page Content</h3>
                </div>
                <button
                  onClick={() => setShowContent(false)}
                  className="text-gray-500 hover:text-gray-300 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-[10px] text-gray-500 mb-1">Title</p>
                  <p className="text-xs text-gray-200">{pageContent.title}</p>
                </div>

                {pageContent.summary && (
                  <div>
                    <p className="text-[10px] text-gray-500 mb-1">AI Summary</p>
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                      <p className="text-xs text-blue-200 leading-relaxed">{pageContent.summary}</p>
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[10px] text-gray-500">Content</p>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(pageContent.content)
                        addToast({ type: 'success', title: 'Copied to clipboard' })
                      }}
                      className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
                    >
                      <Copy size={10} />
                      Copy
                    </button>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-lg p-3 max-h-48 overflow-y-auto">
                    <p className="text-[11px] text-gray-400 leading-relaxed whitespace-pre-wrap font-mono">
                      {pageContent.content}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form Filler */}
        <AnimatePresence>
          {showFormFiller && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="glass rounded-xl p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Edit3 size={14} className="text-gray-500" />
                  <h3 className="text-xs font-semibold text-white">Form Filler</h3>
                </div>
                <button
                  onClick={() => setShowFormFiller(false)}
                  className="text-gray-500 hover:text-gray-300 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="space-y-2 mb-3">
                {formFields.map((field, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={field.selector}
                      onChange={(e) => updateFormField(i, 'selector', e.target.value)}
                      placeholder="CSS selector (e.g., #email)"
                      className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 outline-none focus:border-blue-500/50 transition-colors"
                    />
                    <input
                      value={field.value}
                      onChange={(e) => updateFormField(i, 'value', e.target.value)}
                      placeholder="Value"
                      className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 outline-none focus:border-blue-500/50 transition-colors"
                    />
                    {formFields.length > 1 && (
                      <button
                        onClick={() => removeFormField(i)}
                        className="p-2 rounded-lg glass hover:bg-red-500/20 text-red-400 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={addFormField}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg glass hover:bg-white/10 text-xs text-gray-300 transition-colors"
                >
                  <ChevronDown size={12} />
                  Add Field
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={fillForm}
                  disabled={loading || formFields.every(f => !f.selector || !f.value)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs font-medium disabled:opacity-50 transition-all"
                >
                  <Zap size={12} />
                  Fill Form
                </motion.button>
              </div>

              <p className="text-[10px] text-gray-600 mt-2">
                Example: <code className="text-gray-500">#email</code>, <code className="text-gray-500">input[name="username"]</code>
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Screenshots Gallery */}
        <AnimatePresence>
          {showScreenshots && screenshots.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="glass rounded-xl p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <ImageIcon size={14} className="text-gray-500" />
                  <h3 className="text-xs font-semibold text-white">Screenshots ({screenshots.length})</h3>
                </div>
                <button
                  onClick={() => setShowScreenshots(false)}
                  className="text-gray-500 hover:text-gray-300 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {screenshots.map((screenshot) => (
                  <motion.div
                    key={screenshot.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="group relative aspect-video rounded-lg overflow-hidden border border-white/10 hover:border-blue-500/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedScreenshot(screenshot)}
                  >
                    <img
                      src={`data:image/png;base64,${screenshot.image}`}
                      alt="Screenshot"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          downloadScreenshot(screenshot)
                        }}
                        className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                      >
                        <Download size={12} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteScreenshot(screenshot.id)
                        }}
                        className="p-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    {screenshot.fullPage && (
                      <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-blue-500/80 text-[9px] text-white font-medium">
                        Full
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Actions */}
        {isAvailable && (
          <div className="glass rounded-xl p-4">
            <h3 className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-3">Quick Actions</h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Google', url: 'https://google.com', icon: '🔍' },
                { label: 'GitHub', url: 'https://github.com', icon: '💻' },
                { label: 'YouTube', url: 'https://youtube.com', icon: '🎬' },
                { label: 'ChatGPT', url: 'https://chat.openai.com', icon: '🤖' },
                { label: 'Wikipedia', url: 'https://wikipedia.org', icon: '📚' },
                { label: 'Reddit', url: 'https://reddit.com', icon: '🗨️' },
              ].map((link) => (
                <motion.button
                  key={link.url}
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => openUrl(link.url)}
                  disabled={loading}
                  className="flex flex-col items-center gap-2 p-3 glass hover:border-blue-500/30 hover:bg-white/5 rounded-lg transition-all disabled:opacity-50"
                >
                  <span className="text-2xl">{link.icon}</span>
                  <span className="text-[11px] text-gray-400">{link.label}</span>
                </motion.button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Screenshot Preview Modal */}
      <AnimatePresence>
        {selectedScreenshot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6"
            onClick={() => setSelectedScreenshot(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="max-w-5xl w-full glass-dark rounded-2xl overflow-hidden border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-white/10">
                <div>
                  <p className="text-sm text-white font-medium">Screenshot Preview</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {new Date(selectedScreenshot.timestamp).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => downloadScreenshot(selectedScreenshot)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg glass hover:bg-white/10 text-xs text-gray-300 transition-colors"
                  >
                    <Download size={12} />
                    Download
                  </button>
                  <button
                    onClick={() => setSelectedScreenshot(null)}
                    className="p-1.5 rounded-lg glass hover:bg-white/10 text-gray-400 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Image */}
              <div className="p-4 max-h-[70vh] overflow-auto">
                <img
                  src={`data:image/png;base64,${selectedScreenshot.image}`}
                  alt="Screenshot preview"
                  className="w-full rounded-lg"
                />
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-white/10 bg-white/5">
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span className="flex items-center gap-1.5">
                    <Eye size={11} />
                    {selectedScreenshot.fullPage ? 'Full Page' : 'Viewport'}
                  </span>
                  <span className="flex-1 truncate">{selectedScreenshot.url}</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
