/**
 * VoiceView — Phase 4 Voice Assistant
 *
 * STT:  Web Speech API (built into Electron/Chromium) — no install required.
 *       Falls back gracefully if not available.
 * TTS:  POST /voice/speak → pyttsx3 plays audio through system speakers.
 *       Falls back to browser SpeechSynthesis if backend TTS unavailable.
 * AI:   POST /voice/conversation → Groq LLM (non-streaming, speech-optimised prompt).
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, MicOff, Volume2, VolumeX, Settings2,
  MessageSquare, RefreshCw, ChevronDown, CheckCircle2, XCircle
} from 'lucide-react'
import { useAppStore, GROQ_MODELS } from '../../store/useAppStore'
import { getSettings, stopVoice, testMicrophone as runBackendMicTest } from '../../lib/api'

const BASE = 'http://127.0.0.1:8000'

// ── Web Speech API types ──────────────────────────────────────────────────────
// ── Web Speech API types (Chromium-only; not in the TS DOM lib) ─────────────
interface SpeechRecognitionResultList {
  readonly length: number
  item(index: number): SpeechRecognitionResult
  [index: number]: SpeechRecognitionResult
}
interface SpeechRecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  item(index: number): SpeechRecognitionAlternative
  [index: number]: SpeechRecognitionAlternative
}
interface SpeechRecognitionAlternative {
  readonly transcript: string
  readonly confidence: number
}
interface SpeechRecognitionEvent {
  readonly resultIndex: number
  readonly results: SpeechRecognitionResultList
}
interface SpeechRecognitionErrorEvent {
  readonly error: string
  readonly message?: string
}
interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onstart: (() => void) | null
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
    ultron: any
  }
}

type VoicePhase = 'idle' | 'listening' | 'processing' | 'speaking' | 'error'

interface VoiceCapabilities {
  stt: boolean
  tts_backend: boolean
  tts_browser: boolean
}

// ── Animated waveform bars ────────────────────────────────────────────────────
function Waveform({ phase, color }: { phase: VoicePhase; color: string }): React.JSX.Element {
  const active = phase === 'listening' || phase === 'speaking'
  const BAR_COUNT = 36

  return (
    <div className="flex items-center justify-center gap-[3px] h-16">
      {Array.from({ length: BAR_COUNT }, (_, i) => {
        const center = BAR_COUNT / 2
        const dist = Math.abs(i - center) / center   // 0 at center, 1 at edges
        const baseH = active ? 4 : 3
        const maxH = active
          ? phase === 'speaking'
            ? 48 * (1 - dist * 0.5)
            : 36 * (1 - dist * 0.3)
          : 4

        return (
          <motion.div
            key={i}
            className="rounded-full"
            style={{ backgroundColor: color, width: 3 }}
            animate={{
              height: active ? `${baseH + Math.random() * (maxH - baseH)}px` : `${baseH}px`,
              opacity: active ? 0.7 + (1 - dist) * 0.3 : 0.25,
            }}
            transition={{
              duration: active ? 0.12 + Math.random() * 0.1 : 0.4,
              repeat: active ? Infinity : 0,
              repeatType: 'mirror',
              delay: active ? Math.random() * 0.15 : 0,
              ease: 'easeInOut',
            }}
          />
        )
      })}
    </div>
  )
}

// ── Central orb ───────────────────────────────────────────────────────────────
function VoiceOrb({
  phase, onClick, disabled,
}: {
  phase: VoicePhase
  onClick: () => void
  disabled: boolean
}): React.JSX.Element {
  const colors: Record<VoicePhase, string> = {
    idle:       '#3b82f6',
    listening:  '#10b981',
    processing: '#f59e0b',
    speaking:   '#8b5cf6',
    error:      '#ef4444',
  }
  const labels: Record<VoicePhase, string> = {
    idle:       'Tap to speak',
    listening:  'Listening…',
    processing: 'Thinking…',
    speaking:   'Speaking…',
    error:      'Error — tap to retry',
  }
  const c = colors[phase]

  return (
    <div className="flex flex-col items-center gap-4">
      <motion.button
        onClick={onClick}
        disabled={disabled || phase === 'processing'}
        whileHover={{ scale: phase === 'idle' ? 1.06 : 1 }}
        whileTap={{ scale: 0.94 }}
        className="relative outline-none"
        aria-label={labels[phase]}
      >
        {/* Pulse rings */}
        {(phase === 'listening' || phase === 'speaking') &&
          [1, 2, 3].map((ring) => (
            <motion.span
              key={ring}
              className="absolute inset-0 rounded-full"
              style={{ border: `1px solid ${c}50` }}
              animate={{ scale: [1, 1 + ring * 0.35], opacity: [0.6, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: ring * 0.28, ease: 'easeOut' }}
            />
          ))}

        {/* Orb */}
        <motion.div
          className="w-32 h-32 rounded-full flex items-center justify-center relative z-10"
          style={{
            background: `radial-gradient(circle, ${c}33 0%, ${c}18 100%)`,
            border: `2px solid ${c}60`,
          }}
          animate={{
            boxShadow:
              phase !== 'idle'
                ? [`0 0 30px ${c}40`, `0 0 60px ${c}55`, `0 0 30px ${c}40`]
                : `0 0 20px ${c}20`,
          }}
          transition={{ duration: 1.6, repeat: Infinity }}
        >
          {phase === 'listening' ? (
            <motion.div animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 0.5, repeat: Infinity }}>
              <Mic size={44} style={{ color: c }} />
            </motion.div>
          ) : phase === 'processing' ? (
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}>
              <RefreshCw size={40} style={{ color: c }} />
            </motion.div>
          ) : phase === 'speaking' ? (
            <Volume2 size={44} style={{ color: c }} />
          ) : phase === 'error' ? (
            <MicOff size={44} style={{ color: c }} />
          ) : (
            <Mic size={44} style={{ color: c }} />
          )}
        </motion.div>
      </motion.button>

      {/* Status label */}
      <AnimatePresence mode="wait">
        <motion.p
          key={phase}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="text-sm font-medium tracking-wide"
          style={{ color: colors[phase] }}
        >
          {labels[phase]}
        </motion.p>
      </AnimatePresence>
    </div>
  )
}

// ── Main VoiceView ────────────────────────────────────────────────────────────
export default function VoiceView(): React.JSX.Element {
  const {
    backendStatus, selectedModel, setSelectedModel,
    addToast, setActiveView,
    isListening, setIsListening,
    isSpeaking, setIsSpeaking,
    voiceTranscript, setVoiceTranscript,
    currentConversationId, setCurrentConversationId,
    addMessage,
  } = useAppStore()

  const [phase, setPhase]               = useState<VoicePhase>('idle')
  const [aiResponse, setAiResponse]     = useState('')
  const [history, setHistory]           = useState<{ role: 'user' | 'ai'; text: string }[]>([])
  const [caps, setCaps]                 = useState<VoiceCapabilities | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const [micStatus, setMicStatus]       = useState<'Initializing' | 'Available' | 'Permission Denied' | 'Error' | 'Unavailable'>('Initializing')
  const [micErrorMsg, setMicErrorMsg]   = useState<string>('')
  const [voiceRate, setVoiceRate]       = useState(175)
  const [voiceVol, setVoiceVol]         = useState(0.9)
  const [wakeEnabled, setWakeEnabled]   = useState(false)
  const [wakeWord, setWakeWord]         = useState('hey ultron')

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const wakeRecognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const historyEndRef  = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (backendStatus !== 'online') return
    getSettings()
      .then((settings) => {
        setWakeEnabled(settings.voice_enabled === 'true')
        setWakeWord(settings.wake_word || 'hey ultron')
      })
      .catch(() => {})
  }, [backendStatus])

  // ── Load capabilities ──
  useEffect(() => {
    const SpeechRec = window.SpeechRecognition ?? window.webkitSpeechRecognition
    const hasBrowserTTS = 'speechSynthesis' in window && window.speechSynthesis.getVoices().length > 0 ||
                          'speechSynthesis' in window

    if (backendStatus === 'online') {
      fetch(`${BASE}/voice/status`)
        .then((r) => r.json())
        .then((d) => setCaps({
          stt: !!SpeechRec,
          tts_backend: d.tts_available,
          tts_browser: hasBrowserTTS,
        }))
        .catch(() => setCaps({ stt: !!SpeechRec, tts_backend: false, tts_browser: hasBrowserTTS }))
    } else {
      setCaps({ stt: !!SpeechRec, tts_backend: false, tts_browser: hasBrowserTTS })
    }

    // Check microphone availability on mount
    checkMicrophone()
  }, [backendStatus])

  // ── Microphone Diagnostics ──
  const checkMicrophone = async () => {
    try {
      setMicStatus('Initializing')
      
      // First check native OS permissions via IPC if available
      if (window.ultron?.checkMicrophonePermission) {
        const perm = await window.ultron.checkMicrophonePermission()
        if (perm === 'denied' || perm === 'restricted') {
          setMicStatus('Permission Denied')
          setMicErrorMsg('OS-level microphone permission denied. Check Windows Privacy settings.')
          return
        }
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMicStatus('Unavailable')
        setMicErrorMsg('navigator.mediaDevices is not available')
        return
      }

      // Enumerate devices to see if any audio inputs exist
      const devices = await navigator.mediaDevices.enumerateDevices()
      const hasMic = devices.some(d => d.kind === 'audioinput')
      if (!hasMic) {
        setMicStatus('Unavailable')
        setMicErrorMsg('No microphone hardware detected')
        return
      }

      setMicStatus('Available')
      setMicErrorMsg('')
    } catch (e: any) {
      setMicStatus('Error')
      setMicErrorMsg(e.message || 'Unknown error during mic check')
    }
  }

  const testMicrophone = async () => {
    try {
      if (backendStatus === 'online') {
        const result = await runBackendMicTest()
        if (result.success === false) {
          throw new Error(result.error || 'Backend microphone diagnostic failed')
        }
        addToast({
          type: 'success',
          title: 'Backend Mic Test Complete',
          message: typeof result.rms === 'number' ? `RMS ${result.rms.toFixed(4)}` : 'Audio backend responded',
        })
      }

      // First, try to request OS-level permission natively via IPC (Windows/macOS)
      if (window.ultron?.requestMicrophonePermission) {
        const granted = await window.ultron.requestMicrophonePermission()
        if (!granted) {
          setMicStatus('Permission Denied')
          setMicErrorMsg('Windows blocked microphone access. Opening privacy settings...')
          addToast({ type: 'error', title: 'Permission Denied', message: 'Please enable microphone access in Windows Settings.' })
          return
        }
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      
      const devices = await navigator.mediaDevices.enumerateDevices()
      const audioInputs = devices.filter(d => d.kind === 'audioinput')
      const activeDevice = audioInputs.find(d => d.deviceId === stream.getAudioTracks()[0].getSettings().deviceId) || audioInputs[0]

      setMicStatus('Available')
      setMicErrorMsg('')
      
      addToast({ 
        type: 'success', 
        title: 'Microphone Working', 
        message: `Connected to: ${activeDevice?.label || 'Default Microphone'}` 
      })

      // Release stream
      stream.getTracks().forEach(t => t.stop())
    } catch (e: any) {
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setMicStatus('Permission Denied')
        setMicErrorMsg('Microphone permission denied by the browser/app.')
        addToast({ type: 'error', title: 'Mic Permission Denied', message: 'Access denied.' })
      } else if (e.name === 'NotFoundError') {
        setMicStatus('Unavailable')
        setMicErrorMsg('No microphone found.')
        addToast({ type: 'error', title: 'Mic Not Found', message: 'No recording device found.' })
      } else {
        setMicStatus('Error')
        setMicErrorMsg(e.message)
        addToast({ type: 'error', title: 'Mic Error', message: e.message })
      }
    }
  }

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history])

  // ── Speak helper ──
  const speak = useCallback(async (text: string): Promise<void> => {
    setPhase('speaking')
    setIsSpeaking(true)

    // Try backend TTS first (pyttsx3 — plays through system speakers)
    if (backendStatus === 'online' && caps?.tts_backend) {
      try {
        await fetch(`${BASE}/voice/speak`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, rate: voiceRate, volume: voiceVol, return_audio: false }),
        })
        // pyttsx3 plays async on the server — estimate duration
        const estimatedMs = Math.max(1500, text.split(' ').length * 350)
        await new Promise((r) => setTimeout(r, estimatedMs))
      } catch {
        // Fall through to browser TTS
        await speakBrowser(text)
      }
    } else {
      await speakBrowser(text)
    }

    setPhase('idle')
    setIsSpeaking(false)
  }, [backendStatus, caps, voiceRate, voiceVol])

  const speakBrowser = (text: string): Promise<void> =>
    new Promise((resolve) => {
      if (!('speechSynthesis' in window)) { resolve(); return }
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.rate = voiceRate / 175    // normalize: 175wpm ≈ rate 1.0
      utter.volume = voiceVol
      utter.onend = () => resolve()
      utter.onerror = () => resolve()
      window.speechSynthesis.speak(utter)
    })

  // ── Send transcript to AI ──
  const sendToAI = useCallback(async (transcript: string): Promise<void> => {
    if (!transcript.trim()) return
    setPhase('processing')
    setHistory((h) => [...h, { role: 'user', text: transcript }])

    // Also add to main chat store so it shows in chat view
    addMessage({ role: 'user', content: `[Voice] ${transcript}` })

    try {
      if (backendStatus !== 'online') throw new Error('Backend offline')

      const res = await fetch(`${BASE}/voice/conversation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript,
          conversation_id: currentConversationId,
          model: selectedModel,
          speak_response: false,  // we handle TTS ourselves for better UX
          voice_rate: voiceRate,
          voice_volume: voiceVol,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `HTTP ${res.status}`)
      }

      const data = await res.json()
      const responseText: string = data.response || ''
      const convId: number = data.conversation_id

      setAiResponse(responseText)
      setCurrentConversationId(convId)
      setHistory((h) => [...h, { role: 'ai', text: responseText }])
      addMessage({ role: 'assistant', content: responseText })

      // Speak the response
      await speak(responseText)

    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      setPhase('error')
      setHistory((h) => [...h, { role: 'ai', text: `❌ ${msg}` }])
      addToast({ type: 'error', title: 'Voice AI failed', message: msg })
      setTimeout(() => setPhase('idle'), 2500)
    }
  }, [backendStatus, selectedModel, currentConversationId, speak, addMessage])

  // ── Start / stop listening ──
  const toggleListening = useCallback((): void => {
    if (phase === 'listening') {
      recognitionRef.current?.stop()
      return
    }
    if (phase !== 'idle' && phase !== 'error') return

    const SpeechRec = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!SpeechRec) {
      addToast({ type: 'error', title: 'Speech recognition not available', message: 'Use a Chromium-based browser' })
      setPhase('error')
      setTimeout(() => setPhase('idle'), 2000)
      return
    }

    const rec = new SpeechRec()
    rec.continuous = false
    rec.interimResults = true
    rec.lang = 'en-US'
    recognitionRef.current = rec

    rec.onstart = (): void => {
      if (isSpeaking) {
        stopVoice().catch(() => {})
        window.speechSynthesis?.cancel()
        setIsSpeaking(false)
      }
      setPhase('listening')
      setIsListening(true)
      setVoiceTranscript('')
    }

    rec.onresult = (event): void => {
      let interim = ''
      let final = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript
        if (event.results[i].isFinal) final += t
        else interim += t
      }
      setVoiceTranscript(final || interim)
    }

    rec.onend = (): void => {
      setIsListening(false)
      const transcript = useAppStore.getState().voiceTranscript.trim()
      if (transcript) {
        sendToAI(transcript)
      } else {
        setPhase('idle')
      }
    }

    rec.onerror = (event): void => {
      setIsListening(false)
      if (event.error === 'no-speech') {
        setPhase('idle')
        return
      }
      setPhase('error')
      
      let humanError = event.error
      if (event.error === 'not-allowed') humanError = 'Permission denied'
      if (event.error === 'audio-capture') humanError = 'No microphone found'
      
      addToast({ type: 'error', title: 'Mic error', message: humanError })
      setTimeout(() => setPhase('idle'), 2000)
    }

    try {
      rec.start()
    } catch (e) {
      setPhase('error')
      setTimeout(() => setPhase('idle'), 2000)
    }
  }, [phase, sendToAI, addToast])

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!wakeEnabled || !SpeechRec || phase !== 'idle') {
      wakeRecognitionRef.current?.stop()
      wakeRecognitionRef.current = null
      return
    }

    const rec = new SpeechRec()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    wakeRecognitionRef.current = rec

    rec.onresult = (event): void => {
      let heard = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        heard += event.results[i][0].transcript
      }
      if (heard.toLowerCase().includes(wakeWord.toLowerCase())) {
        stopVoice().catch(() => {})
        window.speechSynthesis?.cancel()
        rec.onend = null
        rec.stop()
        wakeRecognitionRef.current = null
        toggleListening()
      }
    }

    rec.onerror = (): void => {}
    rec.onend = (): void => {
      if (wakeEnabled && useAppStore.getState().isListening === false && phase === 'idle') {
        try { rec.start() } catch { /* already started */ }
      }
    }

    try { rec.start() } catch { /* already started */ }
    return () => {
      rec.onend = null
      rec.stop()
      wakeRecognitionRef.current = null
    }
  }, [wakeEnabled, wakeWord, phase, toggleListening])

  // Keyboard shortcuts: Space = toggle, Esc = stop
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') { e.preventDefault(); toggleListening() }
      if (e.code === 'Escape' && phase === 'listening') {
        recognitionRef.current?.stop()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggleListening, phase])

  const orbColors: Record<VoicePhase, string> = {
    idle: '#3b82f6', listening: '#10b981',
    processing: '#f59e0b', speaking: '#8b5cf6', error: '#ef4444',
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Settings panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-white/5 bg-navy-900/60 overflow-hidden"
          >
            <div className="flex items-center gap-6 px-6 py-3 flex-wrap">
              {/* Model */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-500">Model</span>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="bg-navy-800 border border-white/10 rounded-lg px-2 py-1 text-xs text-gray-300 outline-none"
                >
                  {GROQ_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>

              {/* Rate */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-500">Speed</span>
                <input type="range" min={80} max={280} step={10} value={voiceRate}
                  onChange={(e) => setVoiceRate(Number(e.target.value))}
                  className="w-24 accent-blue-500" />
                <span className="text-[11px] text-gray-400 w-10">{voiceRate}wpm</span>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-500">Volume</span>
                <input type="range" min={0} max={1} step={0.1} value={voiceVol}
                  onChange={(e) => setVoiceVol(Number(e.target.value))}
                  className="w-24 accent-blue-500" />
                <span className="text-[11px] text-gray-400 w-8">{Math.round(voiceVol * 100)}%</span>
              </div>

              {/* Go to chat */}
              <button
                onClick={() => setActiveView('chat')}
                className="flex items-center gap-1.5 text-[11px] text-gray-400 hover:text-blue-400 transition-colors ml-auto"
              >
                <MessageSquare size={12} /> View in Chat
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Capability badges */}
      {caps && (
        <div className="flex items-center gap-2 px-6 py-1.5 border-b border-white/5 flex-wrap">
          {[
            { label: 'STT', ok: caps.stt, detail: caps.stt ? 'Web Speech API' : 'Unavailable' },
            { label: 'TTS', ok: caps.tts_backend || caps.tts_browser, detail: caps.tts_backend ? 'pyttsx3' : caps.tts_browser ? 'Browser' : 'Unavailable' },
            { label: 'AI', ok: backendStatus === 'online', detail: backendStatus === 'online' ? 'Groq' : 'Offline' },
          ].map(({ label, ok, detail }) => (
            <span key={label} className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border ${
              ok ? 'border-green-500/30 text-green-400 bg-green-500/5' : 'border-red-500/20 text-red-400 bg-red-500/5'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-green-400' : 'bg-red-400'}`} />
              {label}: {detail}
            </span>
          ))}
          <button
            onClick={() => setShowDiagnostics((v) => !v)}
            className="ml-auto text-gray-400 hover:text-white transition-colors mr-3"
            title="Diagnostics"
          >
            <span className="text-[10px] uppercase font-bold tracking-wider">Test Mic</span>
          </button>
          <button
            onClick={() => setShowSettings((v) => !v)}
            className="text-gray-600 hover:text-gray-300 transition-colors"
          >
            <Settings2 size={14} />
          </button>
        </div>
      )}

      {/* Diagnostics panel */}
      <AnimatePresence>
        {showDiagnostics && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-white/5 bg-navy-800/40 overflow-hidden"
          >
            <div className="px-6 py-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-300">Microphone Status</span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full border ${
                  micStatus === 'Available' ? 'border-green-500/30 text-green-400 bg-green-500/5' :
                  micStatus === 'Initializing' ? 'border-blue-500/30 text-blue-400 bg-blue-500/5' :
                  'border-red-500/30 text-red-400 bg-red-500/5'
                }`}>
                  {micStatus}
                </span>
              </div>
              
              {micErrorMsg && (
                <div className="text-[11px] text-red-400 bg-red-500/10 p-2 rounded border border-red-500/20">
                  {micErrorMsg}
                </div>
              )}

              <button
                onClick={testMicrophone}
                className="mt-2 py-1.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-[11px] rounded transition-colors self-start"
              >
                Run Microphone Test
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Center panel — orb */}
        <div className="flex-1 flex flex-col items-center justify-center gap-8 relative overflow-hidden px-6">
          {/* Background radial glow */}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: `radial-gradient(ellipse at center, ${orbColors[phase]}10 0%, transparent 65%)`
          }} />

          <Waveform phase={phase} color={orbColors[phase]} />

          <VoiceOrb phase={phase} onClick={toggleListening} disabled={false} />

          {/* Live transcript */}
          <AnimatePresence mode="wait">
            {voiceTranscript && (
              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="max-w-md text-center"
              >
                <p className="text-sm text-gray-300 italic">"{voiceTranscript}"</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Keyboard shortcut hint */}
          <p className="text-[11px] text-gray-600">
            Press <kbd className="border border-gray-700 rounded px-1 py-0.5 text-[10px]">Space</kbd> to talk · <kbd className="border border-gray-700 rounded px-1 py-0.5 text-[10px]">Esc</kbd> to stop{wakeEnabled ? ` · Say "${wakeWord}"` : ''}
          </p>
        </div>

        {/* Right panel — conversation history */}
        <div className="w-72 flex-shrink-0 border-l border-white/5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
            <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Voice History</span>
            {history.length > 0 && (
              <button onClick={() => setHistory([])} className="text-[10px] text-gray-600 hover:text-red-400 transition-colors">
                Clear
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {history.length === 0 ? (
              <p className="text-[11px] text-gray-600 text-center mt-6">No voice history yet</p>
            ) : (
              history.map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    item.role === 'user'
                      ? 'bg-blue-500/10 border border-blue-500/20 text-blue-200'
                      : 'bg-white/5 border border-white/5 text-gray-300'
                  }`}
                >
                  <span className={`text-[9px] font-semibold uppercase tracking-wider block mb-1 ${
                    item.role === 'user' ? 'text-blue-400' : 'text-gray-500'
                  }`}>
                    {item.role === 'user' ? 'You' : 'Ultron'}
                  </span>
                  {item.text}
                </motion.div>
              ))
            )}
            <div ref={historyEndRef} />
          </div>
        </div>
      </div>
    </div>
  )
}
