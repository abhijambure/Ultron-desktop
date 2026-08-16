import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, FileText, MessageSquare, Sparkles, Copy, Check, AlertTriangle } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { useAppStore, GROQ_MODELS } from '../../store/useAppStore'

const BASE = 'http://127.0.0.1:8000'

interface DocResult {
  filename: string; extension: string; char_count: number
  word_count: number; preview: string; text: string; truncated: boolean
}

export default function DocumentsView(): React.JSX.Element {
  const { addToast, backendStatus, selectedModel } = useAppStore()
  const [doc, setDoc] = useState<DocResult | null>(null)
  const [summary, setSummary] = useState('')
  const [answer, setAnswer] = useState('')
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState<'extract' | 'summarize' | 'ask' | null>(null)
  const [copied, setCopied] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const extractDoc = async (file: File): Promise<void> => {
    setLoading('extract')
    setSummary(''); setAnswer('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const r = await fetch(`${BASE}/documents/extract`, { method: 'POST', body: fd })
      const data = await r.json()
      if (!r.ok) throw new Error(data.detail || 'Extraction failed')
      setDoc(data)
      addToast({ type: 'success', title: 'Document extracted', message: `${data.word_count} words` })
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Extraction failed', message: e instanceof Error ? e.message : '' })
    } finally {
      setLoading(null)
    }
  }

  const doSummarize = async (): Promise<void> => {
    if (!doc) return
    setLoading('summarize')
    try {
      const r = await fetch(`${BASE}/documents/summarize`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: doc.text, model: selectedModel }),
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.detail)
      setSummary(data.summary)
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Summarization failed', message: e instanceof Error ? e.message : '' })
    } finally {
      setLoading(null)
    }
  }

  const doAsk = async (): Promise<void> => {
    if (!doc || !question.trim()) return
    setLoading('ask')
    try {
      const r = await fetch(`${BASE}/documents/ask`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: doc.text, question, model: selectedModel }),
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.detail)
      setAnswer(data.answer)
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Q&A failed', message: e instanceof Error ? e.message : '' })
    } finally {
      setLoading(null)
    }
  }

  const handleDrop = (e: React.DragEvent): void => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) extractDoc(file)
  }

  const copyText = (text: string): void => {
    navigator.clipboard.writeText(text)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-3 border-b border-white/5 flex-shrink-0">
        <h2 className="text-sm font-semibold text-white">Document AI</h2>
        <p className="text-[11px] text-gray-500">Extract, summarize, and query your documents</p>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left panel */}
        <div className="w-80 flex-shrink-0 border-r border-white/5 flex flex-col gap-4 p-4 overflow-y-auto">
          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              dragging ? 'border-blue-400 bg-blue-500/10' : 'border-white/10 hover:border-blue-500/40 hover:bg-white/3'
            }`}
          >
            <Upload size={24} className="mx-auto mb-2 text-gray-500" />
            <p className="text-xs text-gray-400">Drop file here or click to upload</p>
            <p className="text-[10px] text-gray-600 mt-1">PDF, DOCX, TXT, MD, CSV</p>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md,.csv,.json"
              onChange={(e) => e.target.files?.[0] && extractDoc(e.target.files[0])} className="hidden" />
          </div>

          {/* Doc info */}
          {doc && (
            <div className="glass rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <FileText size={14} className="text-blue-400" />
                <span className="text-xs font-medium text-white truncate">{doc.filename}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-500">
                <span>{doc.word_count.toLocaleString()} words</span>
                <span>{doc.char_count.toLocaleString()} chars</span>
                {doc.truncated && <span className="col-span-2 text-yellow-500">⚠ Truncated for context</span>}
              </div>
              <p className="text-[10px] text-gray-600 border-t border-white/5 pt-2 line-clamp-3">{doc.preview}</p>
            </div>
          )}

          {/* Actions */}
          {doc && (
            <div className="flex flex-col gap-2">
              <motion.button
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={doSummarize}
                disabled={loading === 'summarize' || backendStatus !== 'online'}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500/20 border border-blue-500/30 text-xs text-blue-300 hover:bg-blue-500/30 disabled:opacity-50 transition-all"
              >
                <Sparkles size={13} className={loading === 'summarize' ? 'animate-spin' : ''} />
                {loading === 'summarize' ? 'Summarizing...' : 'Summarize Document'}
              </motion.button>
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!doc ? (
            <div className="flex items-center justify-center h-full text-gray-600 text-sm">
              Upload a document to get started
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
              {/* Summary */}
              {summary && (
                <div className="glass rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles size={13} className="text-blue-400" />
                      <span className="text-xs font-semibold text-white">Summary</span>
                    </div>
                    <button onClick={() => copyText(summary)} className="text-gray-600 hover:text-gray-300 transition-colors">
                      {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div className="text-xs text-gray-300 leading-relaxed prose-sm">
                    <ReactMarkdown>{summary}</ReactMarkdown>
                  </div>
                </div>
              )}

              {/* Q&A */}
              <div className="glass rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare size={13} className="text-purple-400" />
                  <span className="text-xs font-semibold text-white">Ask a Question</span>
                </div>
                <div className="flex gap-2">
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && doAsk()}
                    placeholder="What is the main conclusion?"
                    className="flex-1 bg-navy-800 border border-white/10 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 outline-none focus:border-blue-500/60"
                  />
                  <button
                    onClick={doAsk}
                    disabled={!question.trim() || loading === 'ask'}
                    className="px-3 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs disabled:opacity-50 transition-colors"
                  >
                    {loading === 'ask' ? '...' : 'Ask'}
                  </button>
                </div>
                {answer && (
                  <div className="mt-3 text-xs text-gray-300 leading-relaxed border-t border-white/5 pt-3">
                    <ReactMarkdown>{answer}</ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
