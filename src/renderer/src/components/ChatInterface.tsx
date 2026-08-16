import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import {
  Send, Mic, Paperclip, Copy, Square,
  User, Bot, Check, Trash2, ChevronDown, Zap
} from 'lucide-react'
import { useAppStore, type Message, GROQ_MODELS } from '../store/useAppStore'
import { streamChat, detectCommand, executeCommand } from '../lib/api'
import { format } from 'date-fns'

// ── Code block with copy ──────────────────────────────────────────────────────

function CodeBlock({ language, code }: { language: string; code: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const handleCopy = (): void => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="relative my-3 rounded-xl overflow-hidden border border-white/10">
      <div className="flex items-center justify-between px-4 py-2 bg-white/5 border-b border-white/5">
        <span className="text-[10px] text-gray-400 font-mono uppercase">{language || 'code'}</span>
        <button onClick={handleCopy} className="flex items-center gap-1.5 text-[10px] text-gray-400 hover:text-white transition-colors">
          {copied ? <Check size={11} className="text-green-400" /> : <Copy size={11} />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={vscDarkPlus}
        customStyle={{ margin: 0, padding: '1rem', background: 'rgba(0,0,0,0.4)', fontSize: '0.75rem', lineHeight: '1.5' }}
        wrapLongLines
      >
        {code}
      </SyntaxHighlighter>
    </div>
  )
}

// ── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({ message }: { message: Message }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const isUser = message.role === 'user'

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} group`}
    >
      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
        isUser ? 'bg-blue-500/20 border border-blue-500/40' : 'bg-white/5 border border-white/10'
      }`}>
        {isUser ? <User size={13} className="text-blue-400" /> : <Bot size={13} className="text-gray-300" />}
      </div>

      <div className={`flex flex-col gap-1 max-w-[78%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div className={`relative px-4 py-3 rounded-2xl text-sm leading-relaxed ${
          isUser
            ? 'bg-blue-600/30 border border-blue-500/30 text-gray-100 rounded-tr-sm'
            : 'bg-white/5 border border-white/[0.08] text-gray-200 rounded-tl-sm'
        }`}>
          {message.isStreaming ? (
            <div className="flex items-start gap-2">
              <span className="text-gray-300 whitespace-pre-wrap">{message.content}</span>
              <span className="flex gap-0.5 mt-1 flex-shrink-0">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i} className="w-1 h-1 rounded-full bg-blue-400"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.2 }}
                  />
                ))}
              </span>
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ className, children }) {
                  const match = /language-(\w+)/.exec(className || '')
                  const code = String(children).replace(/\n$/, '')
                  if (match) return <CodeBlock language={match[1]} code={code} />
                  return <code className="px-1.5 py-0.5 rounded bg-white/10 text-blue-300 font-mono text-xs">{children}</code>
                },
                p({ children }) { return <p className="mb-2 last:mb-0">{children}</p> },
                ul({ children }) { return <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul> },
                ol({ children }) { return <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol> },
                li({ children }) { return <li className="text-gray-300">{children}</li> },
                strong({ children }) { return <strong className="text-white font-semibold">{children}</strong> },
                blockquote({ children }) {
                  return <blockquote className="border-l-2 border-blue-500/50 pl-3 text-gray-400 italic my-2">{children}</blockquote>
                },
                table({ children }) {
                  return (
                    <div className="overflow-x-auto my-3">
                      <table className="w-full text-xs border-collapse border border-white/10 rounded-lg overflow-hidden">{children}</table>
                    </div>
                  )
                },
                th({ children }) { return <th className="px-3 py-2 bg-white/10 text-left font-semibold border border-white/10">{children}</th> },
                td({ children }) { return <td className="px-3 py-2 border border-white/5">{children}</td> },
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}
        </div>

        {/* Meta row */}
        <div className={`flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity ${isUser ? 'flex-row-reverse' : ''}`}>
          <span className="text-[10px] text-gray-600">{format(message.timestamp, 'HH:mm')}</span>
          {message.model && <span className="text-[10px] text-gray-700">{message.model}</span>}
          {message.tokens && <span className="text-[10px] text-gray-700">{message.tokens} tok</span>}
          {!message.isStreaming && (
            <button
              onClick={() => { navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
              className="text-gray-600 hover:text-gray-300 transition-colors"
            >
              {copied ? <Check size={10} className="text-green-400" /> : <Copy size={10} />}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

function TypingIndicator(): React.JSX.Element {
  return (
    <div className="flex gap-3">
      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0 mt-1">
        <Bot size={13} className="text-gray-300" />
      </div>
      <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white/5 border border-white/[0.08]">
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <motion.span key={i} className="w-1.5 h-1.5 rounded-full bg-blue-400"
              animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }} />
          ))}
        </span>
      </div>
    </div>
  )
}

// ── Model selector ────────────────────────────────────────────────────────────

function ModelSelector(): React.JSX.Element {
  const { selectedModel, setSelectedModel } = useAppStore()
  const [open, setOpen] = useState(false)
  const current = GROQ_MODELS.find((m) => m.id === selectedModel) ?? GROQ_MODELS[0]

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-[11px] text-gray-400 hover:text-gray-200 bg-white/5 hover:bg-white/8 border border-white/5 rounded-lg px-2.5 py-1.5 transition-colors"
      >
        <Zap size={11} className="text-blue-400" />
        {current.label}
        <ChevronDown size={10} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-1 left-0 z-50 w-52 glass-dark rounded-xl border border-white/10 shadow-xl overflow-hidden"
          >
            {GROQ_MODELS.map((m) => (
              <button
                key={m.id}
                onClick={() => { setSelectedModel(m.id); setOpen(false) }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-[11px] text-left hover:bg-white/5 transition-colors ${
                  m.id === selectedModel ? 'text-blue-400 bg-blue-500/10' : 'text-gray-300'
                }`}
              >
                {m.id === selectedModel && <Check size={10} />}
                <span className={m.id === selectedModel ? '' : 'ml-3.5'}>{m.label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ChatInterface(): React.JSX.Element {
  const [input, setInput] = useState('')
  const {
    messages, addMessage, updateMessage, clearMessages,
    isGenerating, setIsGenerating,
    backendStatus, selectedModel,
    currentConversationId, setCurrentConversationId,
    addToast, setConversations, conversations
  } = useAppStore()

  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isGenerating])

  // Load conversation list on mount
  useEffect(() => {
    if (backendStatus === 'online' && conversations.length === 0) {
      fetch('http://127.0.0.1:8000/conversations')
        .then((r) => r.json())
        .then((data) => setConversations(Array.isArray(data) ? data : []))
        .catch(() => {/* ignore */})
    }
  }, [backendStatus])

  const handleSend = useCallback(async (): Promise<void> => {
    const text = input.trim()
    if (!text || isGenerating) return
    setInput('')

    if (backendStatus !== 'online') {
      addMessage({ role: 'user', content: text })
      addMessage({
        role: 'assistant',
        content: '⚠️ Backend is offline. Start it with:\n```\nuvicorn main:app --reload\n```'
      })
      return
    }

    addMessage({ role: 'user', content: text })
    setIsGenerating(true)

    // Create streaming assistant message placeholder
    const assistantId = addMessage({ role: 'assistant', content: '', isStreaming: true })

    abortRef.current = new AbortController()

    try {
      const detected = await detectCommand(text, { conversation_id: currentConversationId, model: selectedModel })
      const confidence = Number(detected.data?.intent?.confidence ?? (detected.action_type === 'memory' ? 0.9 : 0))
      const isActionable = detected.action_type !== 'chat' && detected.action_type !== 'unknown' && confidence >= 0.5

      if (isActionable) {
        if (detected.requires_confirmation) {
          updateMessage(assistantId, {
            content: detected.confirmation_prompt || detected.visual_response || 'This command requires confirmation.',
            isStreaming: false,
          })
          addToast({ type: 'info', title: 'Confirmation required', message: detected.confirmation_prompt || text })
          return
        }

        const commandResult = await executeCommand(text, {
          context: { conversation_id: currentConversationId, model: selectedModel },
        })
        updateMessage(assistantId, {
          content: commandResult.visual_response || commandResult.spoken_response || (commandResult.success ? 'Done.' : commandResult.error || 'Command failed.'),
          isStreaming: false,
        })
        addToast({
          type: commandResult.success ? 'success' : commandResult.requires_confirmation ? 'info' : 'error',
          title: commandResult.success ? 'Command executed' : commandResult.requires_confirmation ? 'Confirmation required' : 'Command failed',
          message: commandResult.confirmation_prompt || commandResult.error || commandResult.action_type,
        })
        return
      }

      const response = await streamChat({
        message: text,
        conversation_id: currentConversationId,
        model: selectedModel,
      })

      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''
      let tokenCount = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (!raw) continue

          try {
            const parsed = JSON.parse(raw)

            if (parsed.type === 'agent_route') {
              addToast({
                type: 'info',
                title: `Routed to ${String(parsed.route?.primary_agent ?? 'agent')}`,
                message: parsed.route?.requires_plan ? 'Planner will prepare steps first.' : parsed.route?.reason,
              })
            } else if (parsed.type === 'agent_plan') {
              const steps = Array.isArray(parsed.steps) ? parsed.steps : []
              const planText = steps
                .map((step: { title: string; agent: string; requires_confirmation?: boolean }) =>
                  `- ${step.requires_confirmation ? '[approval] ' : ''}${step.title} (${step.agent})`
                )
                .join('\n')
              accumulated = `**Plan before execution**\n\n${planText}\n\n---\n\n`
              updateMessage(assistantId, { content: accumulated, isStreaming: true })
            } else if (parsed.type === 'meta') {
              setCurrentConversationId(parsed.conversation_id)
            } else if (parsed.type === 'token') {
              accumulated += parsed.content
              updateMessage(assistantId, { content: accumulated, isStreaming: true })
            } else if (parsed.type === 'done') {
              tokenCount = parsed.tokens ?? 0
              updateMessage(assistantId, {
                content: accumulated,
                isStreaming: false,
                tokens: tokenCount,
                model: selectedModel,
              })
              // Refresh conversations list
              fetch('http://127.0.0.1:8000/conversations')
                .then((r) => r.json())
                .then((data) => setConversations(Array.isArray(data) ? data : []))
                .catch(() => {/* ignore */})
            } else if (parsed.type === 'error') {
              updateMessage(assistantId, {
                content: `❌ Error: ${parsed.message}`,
                isStreaming: false,
              })
              addToast({ type: 'error', title: 'Groq error', message: parsed.message })
            }
          } catch {
            // Non-JSON line, skip
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      updateMessage(assistantId, {
        content: `❌ ${msg}\n\nMake sure your **GROQ_API_KEY** is set in \`backend/.env\`.`,
        isStreaming: false,
      })
      addToast({ type: 'error', title: 'Chat failed', message: msg })
    } finally {
      setIsGenerating(false)
      abortRef.current = null
    }
  }, [input, isGenerating, backendStatus, selectedModel, currentConversationId])

  const handleStop = (): void => {
    abortRef.current?.abort()
    setIsGenerating(false)
    // Mark last streaming message as done
    const last = messages.findLast((m) => m.isStreaming)
    if (last) updateMessage(last.id, { isStreaming: false })
  }

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const adjustTextarea = (): void => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'
  }

  const isEmpty = messages.length === 0

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Bot size={14} className="text-blue-400" />
          <span className="text-xs font-medium text-gray-300">
            {currentConversationId ? `Chat #${currentConversationId}` : 'New Chat'}
          </span>
          <ModelSelector />
        </div>
        {messages.length > 0 && (
          <button
            onClick={() => { clearMessages(); addToast({ type: 'info', title: 'Chat cleared' }) }}
            className="flex items-center gap-1.5 text-[10px] text-gray-600 hover:text-red-400 transition-colors"
          >
            <Trash2 size={11} /> Clear
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {isEmpty ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center h-full gap-6 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center"
              style={{ boxShadow: '0 0 30px rgba(59,130,246,0.15)' }}>
              <Bot size={28} className="text-blue-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">How can I help?</h3>
              <p className="text-sm text-gray-500 max-w-xs">
                {backendStatus === 'online'
                  ? 'Powered by Groq. Ask me anything.'
                  : '⚠️ Backend offline — start it to enable AI.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
              {['Write a Python script', 'Explain machine learning', 'Automate my workflow', 'Help me debug code'].map((s) => (
                <button key={s} onClick={() => setInput(s)}
                  className="text-xs text-gray-400 hover:text-white border border-white/5 hover:border-blue-500/30 rounded-lg px-3 py-2 text-left transition-all hover:bg-blue-500/5">
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <>
            {messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)}
            {isGenerating && !messages.some((m) => m.isStreaming) && <TypingIndicator />}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 pb-4 pt-2 flex-shrink-0">
        <div className={`flex items-end gap-2 rounded-2xl border transition-all duration-200 p-2 ${
          input ? 'border-blue-500/40 bg-navy-800 shadow-[0_0_20px_rgba(59,130,246,0.1)]' : 'border-white/[0.08] bg-white/5'
        }`}>
          <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
            onClick={() => addToast({ type: 'info', title: 'File upload coming in Phase 8' })}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-blue-500/20 flex items-center justify-center text-gray-500 hover:text-blue-400 transition-colors flex-shrink-0">
            <Paperclip size={13} />
          </motion.button>

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => { setInput(e.target.value); adjustTextarea() }}
            onKeyDown={handleKeyDown}
            placeholder={backendStatus === 'online' ? 'Message Ultron...' : 'Backend offline...'}
            rows={1}
            disabled={backendStatus !== 'online' && backendStatus !== 'offline'}
            className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-600 resize-none outline-none py-1.5 max-h-32 leading-relaxed disabled:opacity-40"
            style={{ height: 36 }}
          />

          <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
            onClick={() => addToast({ type: 'info', title: 'Voice input coming in Phase 4' })}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-blue-500/20 flex items-center justify-center text-gray-500 hover:text-blue-400 transition-colors flex-shrink-0">
            <Mic size={13} />
          </motion.button>

          <AnimatePresence mode="wait">
            {isGenerating ? (
              <motion.button key="stop"
                initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} whileTap={{ scale: 0.9 }}
                onClick={handleStop}
                className="w-8 h-8 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 hover:bg-red-500/30 transition-colors flex-shrink-0">
                <Square size={11} fill="currentColor" />
              </motion.button>
            ) : (
              <motion.button key="send"
                initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.9 }}
                onClick={handleSend}
                disabled={!input.trim()}
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all flex-shrink-0 ${
                  input.trim()
                    ? 'bg-blue-500 hover:bg-blue-400 text-white shadow-[0_0_12px_rgba(59,130,246,0.4)]'
                    : 'bg-white/5 text-gray-600 cursor-not-allowed'
                }`}>
                <Send size={13} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <p className="text-center text-[10px] text-gray-700 mt-2">
          Enter to send · Shift+Enter for new line · Groq Powered
        </p>
      </div>
    </div>
  )
}

