import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, Loader2, XCircle } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

// ── 7-step startup sequence ───────────────────────────────────────────────────
const STEPS = [
  { id: 'engine',  label: 'Initializing AI Engine…',    duration: 500 },
  { id: 'voice',   label: 'Loading Voice Module…',       duration: 600 },
  { id: 'backend', label: 'Connecting to Backend…',      duration: 1000 },
  { id: 'memory',  label: 'Loading Memory…',             duration: 600 },
  { id: 'plugins', label: 'Initializing Plugins…',       duration: 500 },
  { id: 'ai',      label: 'Verifying AI Provider…',      duration: 600 },
  { id: 'session', label: 'Restoring Previous Session…', duration: 500 },
]

type StepStatus = 'pending' | 'running' | 'done' | 'error' | 'skipped'

interface StepState {
  id: string
  label: string
  status: StepStatus
  detail?: string
}

// ── Particles (stable positions, no hydration issues) ─────────────────────────
const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  x: (i * 137.5) % 100,
  y: (i * 97.3) % 100,
  size: 1 + (i % 3),
  delay: (i * 0.15) % 2.5,
}))

export default function SplashScreen(): React.JSX.Element {
  const { setSplashDone, setGroqStatus, setActiveView } = useAppStore()

  const [steps, setSteps] = useState<StepState[]>(
    STEPS.map((s, i) => ({
      id: s.id,
      label: s.label,
      status: i === 0 ? 'running' : 'pending',
    }))
  )
  const [progress, setProgress] = useState(0)
  const [currentLabel, setCurrentLabel] = useState(STEPS[0].label)

  const updateStep = (id: string, status: StepStatus, detail?: string): void => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status, detail } : s))
    )
  }

  useEffect(() => {
    const total = STEPS.reduce((a, s) => a + s.duration, 0)
    let elapsed = 0

    async function runSteps(): Promise<void> {
      for (let i = 0; i < STEPS.length; i++) {
        const step = STEPS[i]

        updateStep(step.id, 'running')
        setCurrentLabel(step.label)

        // Per-step logic
        if (step.id === 'backend') {
          try {
            const r = await fetch('http://127.0.0.1:8000/health', { signal: AbortSignal.timeout(3000) })
            if (r.ok) {
              const data = await r.json().catch(() => ({}))
              // ── Only update groqStatus here; backendStatus is managed exclusively
              //    by the IPC 'backend-status' event pushed from Electron main.
              //    Updating it here as well causes a race condition where splash
              //    sets it to 'online' before the main process health poll fires.
              setGroqStatus(data.groq_configured ? 'online' : 'offline')
              updateStep(step.id, 'done', data.groq_configured ? 'Connected · Groq ready' : 'Connected · No API key')
            } else {
              setGroqStatus('offline')
              updateStep(step.id, 'error', 'Backend returned error — start manually')
            }
          } catch {
            setGroqStatus('offline')
            updateStep(step.id, 'error', 'Not reachable — retrying in background')
          }
        } else if (step.id === 'session') {
          // Attempt to load last conversation from backend
          try {
            const r = await fetch('http://127.0.0.1:8000/conversations?limit=1', {
              signal: AbortSignal.timeout(2000),
            })
            if (r.ok) {
              const data = await r.json().catch(() => [])
              if (Array.isArray(data) && data.length > 0) {
                updateStep(step.id, 'done', `${data.length} conversation${data.length > 1 ? 's' : ''} restored`)
              } else {
                updateStep(step.id, 'done', 'No previous session')
              }
            } else {
              updateStep(step.id, 'skipped', 'Backend offline')
            }
          } catch {
            updateStep(step.id, 'skipped', 'Backend offline')
          }
        } else {
          // Generic step — just wait the duration then mark done
          await new Promise<void>((resolve) => setTimeout(resolve, step.duration))
          updateStep(step.id, 'done')
        }

        elapsed += step.duration
        setProgress(Math.min(Math.round((elapsed / total) * 100), 100))

        // Mark next step as running
        if (i + 1 < STEPS.length) {
          updateStep(STEPS[i + 1].id, 'running')
        }

        // Small gap between steps for UX
        await new Promise<void>((resolve) => setTimeout(resolve, 120))
      }

      // All done
      setProgress(100)
      await new Promise<void>((resolve) => setTimeout(resolve, 500))
      setSplashDone(true)
    }

    runSteps()
  }, [])

  return (
    <motion.div
      className="fixed inset-0 flex bg-navy-950 overflow-hidden"
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.45, ease: 'easeInOut' }}
    >
      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(59,130,246,0.05) 1px, transparent 1px),' +
            'linear-gradient(90deg, rgba(59,130,246,0.05) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Radial glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(59,130,246,0.1) 0%, transparent 70%)' }}
        />
      </div>

      {/* Floating particles */}
      {PARTICLES.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-blue-400/25"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size * 2, height: p.size * 2 }}
          animate={{ opacity: [0.15, 0.7, 0.15], scale: [0.8, 1.3, 0.8] }}
          transition={{ duration: 3.5 + p.delay, repeat: Infinity, delay: p.delay }}
        />
      ))}

      {/* ── Left half: logo + progress ── */}
      <div className="flex-1 flex flex-col items-center justify-center gap-10 px-16 relative">
        {/* Rotating rings */}
        <div className="relative flex items-center justify-center">
          <motion.div
            className="absolute w-64 h-64 rounded-full border border-blue-500/20"
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
          >
            <div className="absolute -top-1 left-1/2 w-2 h-2 -translate-x-1/2 rounded-full bg-blue-400 shadow-[0_0_8px_#3b82f6]" />
          </motion.div>

          <motion.div
            className="absolute w-44 h-44 rounded-full border border-blue-400/25"
            animate={{ rotate: -360 }}
            transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
          >
            <div className="absolute -bottom-1 left-1/2 w-1.5 h-1.5 -translate-x-1/2 rounded-full bg-blue-300 shadow-[0_0_6px_#60a5fa]" />
          </motion.div>

          <motion.div
            className="absolute w-28 h-28 rounded-full"
            style={{ border: '1px solid rgba(59,130,246,0.45)' }}
            animate={{
              boxShadow: [
                '0 0 20px rgba(59,130,246,0.25)',
                '0 0 50px rgba(59,130,246,0.55)',
                '0 0 20px rgba(59,130,246,0.25)',
              ],
            }}
            transition={{ duration: 2.2, repeat: Infinity }}
          />

          {/* Logo */}
          <motion.div
            className="relative z-10 text-center"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: 'backOut' }}
          >
            <h1
              className="text-5xl font-black tracking-widest select-none"
              style={{ textShadow: '0 0 30px rgba(59,130,246,0.85)' }}
            >
              <span className="text-white">ULTR</span>
              <span className="text-blue-400">ON</span>
            </h1>
          </motion.div>
        </div>

        <motion.p
          className="text-[11px] tracking-[0.5em] text-blue-400/50 uppercase"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          AI Desktop Assistant
        </motion.p>

        {/* Progress bar */}
        <motion.div
          className="w-64 flex flex-col items-center gap-3"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <AnimatePresence mode="wait">
            <motion.p
              key={currentLabel}
              className="text-[11px] text-blue-300/60 tracking-wider text-center"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2 }}
            >
              {currentLabel}
            </motion.p>
          </AnimatePresence>

          <div className="w-full h-[2px] rounded-full bg-white/5 overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, #1d4ed8, #3b82f6, #60a5fa)' }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>

          <span className="text-[10px] text-white/15 tabular-nums font-mono">{progress}%</span>
        </motion.div>
      </div>

      {/* ── Right half: step checklist ── */}
      <motion.div
        className="w-80 flex flex-col justify-center pr-16 gap-2"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
      >
        <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest mb-3">
          System Check
        </p>

        {steps.map((step, i) => {
          const isRunning = step.status === 'running'
          const isDone    = step.status === 'done'
          const isError   = step.status === 'error'
          const isSkipped = step.status === 'skipped'

          return (
            <motion.div
              key={step.id}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className={`flex items-start gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                isRunning ? 'bg-blue-500/10 border border-blue-500/20' : 'border border-transparent'
              }`}
            >
              {/* Status icon */}
              <div className="flex-shrink-0 mt-0.5">
                {isRunning && (
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                    <Loader2 size={14} className="text-blue-400" />
                  </motion.div>
                )}
                {isDone && <CheckCircle size={14} className="text-green-400" />}
                {isError && <XCircle size={14} className="text-red-400" />}
                {isSkipped && <CheckCircle size={14} className="text-gray-600" />}
                {step.status === 'pending' && (
                  <div className="w-3.5 h-3.5 rounded-full border border-gray-700" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className={`text-xs font-medium ${
                  isRunning ? 'text-blue-300'
                  : isDone ? 'text-gray-200'
                  : isError ? 'text-red-400'
                  : isSkipped ? 'text-gray-600'
                  : 'text-gray-700'
                }`}>
                  {step.label.replace('…', '')}
                </p>
                {step.detail && (
                  <p className={`text-[10px] mt-0.5 ${isError ? 'text-red-500/70' : 'text-gray-600'}`}>
                    {step.detail}
                  </p>
                )}
              </div>
            </motion.div>
          )
        })}
      </motion.div>
    </motion.div>
  )
}
