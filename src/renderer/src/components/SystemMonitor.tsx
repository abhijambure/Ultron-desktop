import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Cpu, MemoryStick, HardDrive, Wifi, Battery, Terminal, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import { format } from 'date-fns'
import { useAppStore } from '../store/useAppStore'
import { getSystemMetrics, type SystemMetrics } from '../lib/api'

// ── Metric bar ────────────────────────────────────────────────────────────────

function MetricBar({ label, value, unit = '%', icon: Icon, color, extra }: {
  label: string; value: number; unit?: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  color: string; extra?: string
}): React.JSX.Element {
  const clamped = Math.min(100, Math.max(0, value))
  const barColor = clamped > 85 ? '#ef4444' : clamped > 65 ? '#f59e0b' : color

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon size={11} className="text-gray-500" />
          <span className="text-[11px] text-gray-400">{label}</span>
        </div>
        <span className="text-[11px] font-mono text-gray-300 tabular-nums">
          {unit === '%' ? `${clamped}%` : `${value} ${unit}`}
          {extra && <span className="text-gray-600 ml-1">{extra}</span>}
        </span>
      </div>
      <div className="h-1 rounded-full bg-white/5 overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: barColor }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      </div>
    </div>
  )
}

// ── Backend logs panel ────────────────────────────────────────────────────────

function LogsPanel({ logs }: { logs: string[] }): React.JSX.Element {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  return (
    <div className="h-36 overflow-y-auto bg-black/40 rounded-lg p-2 font-mono">
      {logs.length === 0 ? (
        <p className="text-[10px] text-gray-700 italic">No log output yet…</p>
      ) : (
        logs.map((line, i) => (
          <p
            key={i}
            className={`text-[10px] leading-relaxed break-all ${
              line.includes('Ready') || line.includes('startup complete')
                ? 'text-green-400'
                : line.includes('ERR') || line.includes('error') || line.includes('Error')
                ? 'text-red-400'
                : line.includes('Restart') || line.includes('Stopping')
                ? 'text-yellow-400'
                : 'text-gray-500'
            }`}
          >
            {line}
          </p>
        ))
      )}
      <div ref={bottomRef} />
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function SystemMonitor(): React.JSX.Element {
  const { backendStatus, groqStatus, addToast } = useAppStore()
  const [time, setTime]               = useState(new Date())
  const [metrics, setMetrics]         = useState<SystemMetrics | null>(null)
  const [logs, setLogs]               = useState<string[]>([])
  const [showLogs, setShowLogs]       = useState(false)
  const [backendPid, setBackendPid]   = useState<number | null>(null)
  const [restartCount, setRestartCount] = useState(0)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Clock ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // ── Subscribe to backend log stream from main process ─────────────────────
  useEffect(() => {
    // Load existing logs
    window.ultron?.getBackendLogs().then((existing) => {
      if (existing?.length) setLogs(existing)
    }).catch(() => {})

    // Subscribe to live log lines
    const unsubLog = window.ultron?.onBackendLog((line) => {
      setLogs((prev) => {
        const next = [...prev, line]
        return next.length > 400 ? next.slice(-400) : next
      })
    })

    // Subscribe to backend info (PID, restart count)
    const unsubInfo = window.ultron?.onBackendInfo((info) => {
      setBackendPid(info.pid)
      setRestartCount(info.restarts)
    })

    // Initial sync
    window.ultron?.getBackendStatus().then((s) => {
      if (s) {
        setBackendPid(s.pid)
        setRestartCount(s.restarts)
      }
    }).catch(() => {})

    return () => {
      unsubLog?.()
      unsubInfo?.()
    }
  }, [])

  // ── System metrics polling ─────────────────────────────────────────────────
  useEffect(() => {
    if (backendStatus !== 'online') {
      if (pollRef.current) clearInterval(pollRef.current)
      return
    }
    const poll = (): void => {
      getSystemMetrics().then((data) => setMetrics(data)).catch(() => {})
    }
    poll()
    pollRef.current = setInterval(poll, 3000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [backendStatus])

  const cpu      = metrics?.cpu.percent ?? 0
  const ram      = metrics?.ram.percent ?? 0
  const disk     = metrics?.disk.percent ?? 0
  const battery  = metrics?.battery.percent ?? 100
  const plugged  = metrics?.battery.plugged ?? true
  const hasBat   = metrics?.battery.available ?? false

  const serviceItems = [
    { label: 'Backend API',  status: backendStatus },
    { label: 'Groq AI',      status: groqStatus },
    { label: 'Voice',        status: 'offline' as const },
    { label: 'Memory DB',    status: backendStatus === 'online' ? ('online' as const) : ('offline' as const) },
    { label: 'Automation',   status: 'offline' as const },
    { label: 'Browser',      status: 'offline' as const },
  ]

  const dotClass = (s: string): string =>
    s === 'online'   ? 'bg-green-400 shadow-[0_0_5px_#4ade80]' :
    s === 'checking' ? 'bg-yellow-400 animate-pulse' : 'bg-gray-600'
  const textClass = (s: string): string =>
    s === 'online' ? 'text-green-400' : s === 'checking' ? 'text-yellow-400' : 'text-gray-600'

  return (
    <aside className="w-56 flex-shrink-0 flex flex-col gap-3 overflow-y-auto py-3 px-3 border-l border-white/5 bg-navy-900/50">

      {/* Clock */}
      <div className="glass rounded-xl p-3 text-center flex-shrink-0">
        <div className="text-2xl font-mono font-bold text-white tabular-nums">
          {format(time, 'HH:mm:ss')}
        </div>
        <div className="text-[10px] text-gray-500 mt-0.5">
          {format(time, 'EEE, MMM d yyyy')}
        </div>
      </div>

      {/* System metrics */}
      <div className="glass rounded-xl p-3 flex flex-col gap-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Cpu size={11} className="text-blue-400" />
            <span className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider">System</span>
          </div>
          {backendStatus !== 'online' && (
            <span className="text-[9px] text-gray-600">offline</span>
          )}
        </div>
        <MetricBar label="CPU"     value={Math.round(cpu)}  icon={Cpu}         color="#3b82f6"
          extra={metrics ? `${metrics.cpu.cores}c` : ''} />
        <MetricBar label="RAM"     value={Math.round(ram)}  icon={MemoryStick} color="#8b5cf6"
          extra={metrics ? `${metrics.ram.used_gb}/${metrics.ram.total_gb}GB` : ''} />
        <MetricBar label="Disk"    value={Math.round(disk)} icon={HardDrive}   color="#06b6d4"
          extra={metrics ? `${metrics.disk.free_gb}GB free` : ''} />
        <MetricBar label="Network" value={0}   unit="KB/s"  icon={Wifi}        color="#10b981" />
        {hasBat && (
          <MetricBar
            label={plugged ? 'Battery ⚡' : 'Battery'}
            value={Math.round(battery)} icon={Battery} color="#f59e0b" />
        )}
      </div>

      {/* Service status */}
      <div className="glass rounded-xl p-3 flex flex-col gap-2 flex-shrink-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          <span className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider">Services</span>
        </div>
        {serviceItems.map(({ label, status }) => (
          <div key={label} className="flex items-center justify-between">
            <span className="text-[11px] text-gray-400">{label}</span>
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${dotClass(status)}`} />
              <span className={`text-[10px] font-medium capitalize ${textClass(status)}`}>
                {status === 'checking' ? '…' : status}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Backend info: PID + restarts */}
      <div className="glass rounded-xl p-3 flex flex-col gap-2 flex-shrink-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <Terminal size={11} className="text-blue-400" />
          <span className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider">Backend</span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">PID</span>
          <span className="text-gray-300 font-mono">{backendPid ?? '—'}</span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">Restarts</span>
          <span className={`font-mono ${restartCount > 0 ? 'text-yellow-400' : 'text-gray-300'}`}>
            {restartCount}
          </span>
        </div>
        {metrics && (
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-gray-500">Uptime</span>
            <span className="text-gray-300 font-mono">
              {Math.floor(metrics.uptime_seconds / 60)}m {metrics.uptime_seconds % 60}s
            </span>
          </div>
        )}
        <button
          onClick={() =>
            window.ultron?.restartBackend().then(() =>
              addToast({ type: 'info', title: 'Backend restarting…' })
            )
          }
          className="flex items-center gap-1.5 text-[10px] text-gray-600 hover:text-blue-400 transition-colors mt-1 w-fit"
        >
          <RefreshCw size={10} /> Restart
        </button>
      </div>

      {/* Backend logs panel */}
      <div className="glass rounded-xl overflow-hidden flex-shrink-0">
        <button
          onClick={() => setShowLogs((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-2 text-[10px] font-semibold text-gray-400 hover:text-gray-200 uppercase tracking-wider transition-colors"
        >
          <div className="flex items-center gap-1.5">
            <Terminal size={10} />
            Backend Logs
          </div>
          {showLogs ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
        </button>
        <AnimatePresence>
          {showLogs && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="overflow-hidden"
            >
              <div className="px-2 pb-2">
                <LogsPanel logs={logs} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </aside>
  )
}
