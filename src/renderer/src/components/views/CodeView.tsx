import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Code2, Play, Sparkles, Copy, Check, ChevronDown } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import ReactMarkdown from 'react-markdown'
import { useAppStore, GROQ_MODELS } from '../../store/useAppStore'

const BASE = 'http://127.0.0.1:8000'

const LANGUAGES = ['python', 'javascript', 'typescript', 'java', 'cpp', 'go', 'rust', 'bash', 'sql']
const ACTIONS = [
  { id: 'generate', label: 'Generate Code', prompt: (code: string, lang: string) =>
    `Generate ${lang} code for: ${code}` },
  { id: 'explain', label: 'Explain Code', prompt: (code: string, lang: string) =>
    `Explain this ${lang} code in detail:\n\n\`\`\`${lang}\n${code}\n\`\`\`` },
  { id: 'refactor', label: 'Refactor', prompt: (code: string, lang: string) =>
    `Refactor and improve this ${lang} code:\n\n\`\`\`${lang}\n${code}\n\`\`\`` },
  { id: 'debug', label: 'Debug', prompt: (code: string, lang: string) =>
    `Find and fix bugs in this ${lang} code:\n\n\`\`\`${lang}\n${code}\n\`\`\`` },
  { id: 'tests', label: 'Write Tests', prompt: (code: string, lang: string) =>
    `Write comprehensive unit tests for this ${lang} code:\n\n\`\`\`${lang}\n${code}\n\`\`\`` },
  { id: 'docs', label: 'Add Docs', prompt: (code: string, lang: string) =>
    `Add documentation/comments to this ${lang} code:\n\n\`\`\`${lang}\n${code}\n\`\`\`` },
]

export default function CodeView(): React.JSX.Element {
  const { addToast, selectedModel, backendStatus } = useAppStore()
  const [code, setCode] = useState('# Write or paste your code here\n\ndef hello_world():\n    print("Hello from Ultron!")\n')
  const [lang, setLang] = useState('python')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const runAction = async (action: typeof ACTIONS[0]): Promise<void> => {
    if (!code.trim() || backendStatus !== 'online') return
    setLoading(action.id)
    setResult('')
    const prompt = action.prompt(code, lang)

    try {
      const res = await fetch(`${BASE}/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, model: selectedModel }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue
          try {
            const parsed = JSON.parse(line.slice(6))
            if (parsed.type === 'token') {
              accumulated += parsed.content
              setResult(accumulated)
            } else if (parsed.type === 'error') {
              throw new Error(parsed.message)
            }
          } catch { /* skip non-JSON */ }
        }
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: action.label + ' failed', message: e instanceof Error ? e.message : '' })
    } finally {
      setLoading(null)
    }
  }

  const copy = (text: string): void => {
    navigator.clipboard.writeText(text)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Code2 size={14} className="text-blue-400" />
          <span className="text-sm font-semibold text-white">Code Assistant</span>
        </div>
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className="bg-navy-800 border border-white/10 rounded-lg px-2 py-1 text-xs text-gray-300 outline-none"
        >
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Editor panel */}
        <div className="flex flex-col flex-1 min-w-0 border-r border-white/5">
          <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
            <span className="text-[10px] text-gray-500 uppercase tracking-wider">Editor</span>
            <span className="text-[10px] text-gray-600">{code.split('\n').length} lines</span>
          </div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="flex-1 bg-transparent font-mono text-xs text-gray-200 p-4 resize-none outline-none leading-relaxed"
            style={{ tabSize: 2 }}
          />
          {/* Action buttons */}
          <div className="flex flex-wrap gap-2 p-3 border-t border-white/5">
            {ACTIONS.map((action) => (
              <motion.button
                key={action.id}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={() => runAction(action)}
                disabled={loading !== null || backendStatus !== 'online'}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all disabled:opacity-40 ${
                  loading === action.id
                    ? 'bg-blue-500/30 border border-blue-500/50 text-blue-300'
                    : 'bg-white/5 hover:bg-blue-500/15 border border-white/5 hover:border-blue-500/30 text-gray-300 hover:text-blue-300'
                }`}
              >
                {loading === action.id
                  ? <motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity }}>⟳</motion.span>
                  : <Sparkles size={10} />}
                {action.label}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Result panel */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
            <span className="text-[10px] text-gray-500 uppercase tracking-wider">AI Response</span>
            {result && (
              <button onClick={() => copy(result)} className="text-gray-600 hover:text-gray-300 transition-colors">
                {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {!result && !loading ? (
              <div className="flex items-center justify-center h-full text-gray-600 text-sm">
                Select an action to get AI assistance
              </div>
            ) : (
              <div className="text-xs text-gray-300 leading-relaxed">
                <ReactMarkdown
                  components={{
                    code({ className, children }) {
                      const match = /language-(\w+)/.exec(className || '')
                      const codeStr = String(children).replace(/\n$/, '')
                      if (match) {
                        return (
                          <div className="my-2 rounded-xl overflow-hidden border border-white/10">
                            <div className="flex justify-between px-3 py-1.5 bg-white/5 text-[10px] text-gray-500">
                              <span>{match[1]}</span>
                              <button onClick={() => copy(codeStr)} className="hover:text-white transition-colors">
                                {copied ? 'Copied!' : 'Copy'}
                              </button>
                            </div>
                            <SyntaxHighlighter language={match[1]} style={vscDarkPlus}
                              customStyle={{ margin: 0, padding: '0.75rem', background: 'rgba(0,0,0,0.4)', fontSize: '0.7rem' }}>
                              {codeStr}
                            </SyntaxHighlighter>
                          </div>
                        )
                      }
                      return <code className="px-1 py-0.5 rounded bg-white/10 text-blue-300 font-mono">{children}</code>
                    },
                    p({ children }) { return <p className="mb-2">{children}</p> },
                  }}
                >
                  {result}
                </ReactMarkdown>
                {loading && (
                  <motion.span className="inline-flex gap-0.5 ml-1">
                    {[0,1,2].map((i) => (
                      <motion.span key={i} className="w-1 h-1 rounded-full bg-blue-400 inline-block"
                        animate={{ opacity: [0.3,1,0.3] }} transition={{ duration: 0.8, repeat: Infinity, delay: i*0.2 }} />
                    ))}
                  </motion.span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
