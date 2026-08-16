import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Server, Zap, Mic, Brain, Bot, Globe } from 'lucide-react'
import { useAppStore, type BackendStatus } from '../store/useAppStore'

const BASE = 'http://127.0.0.1:8000'

interface ServiceCard {
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  status: BackendStatus | 'offline'
  description: string
}

function Card({ service, index }: { service: ServiceCard; index: number }): React.JSX.Element {
  const Icon = service.icon
  const isOnline = service.status === 'online'
  const isChecking = service.status === 'checking'

  const borderColor = isOnline ? 'border-green-500/30' : isChecking ? 'border-yellow-500/20' : 'border-white/5'
  const glowColor = isOnline ? 'shadow-[0_0_12px_rgba(74,222,128,0.1)]' : ''
  const dotColor = isOnline ? 'bg-green-400 shadow-[0_0_6px_#4ade80]' : isChecking ? 'bg-yellow-400 animate-pulse' : 'bg-gray-600'
  const iconBg = isOnline ? 'bg-green-500/10 text-green-400' : isChecking ? 'bg-yellow-500/10 text-yellow-400' : 'bg-white/5 text-gray-600'
  const statusText = isOnline ? 'Online' : isChecking ? 'Connecting' : 'Offline'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className={`flex items-center gap-3 p-3 rounded-xl border ${borderColor} ${glowColor} bg-white/3 hover:bg-white/5 transition-all`}
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
        <Icon size={14} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-gray-200">{service.label}</div>
        <div className="text-[10px] text-gray-600 truncate">{service.description}</div>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
        <span className={`text-[10px] font-medium ${isOnline ? 'text-green-400' : isChecking ? 'text-yellow-400' : 'text-gray-600'}`}>
          {statusText}
        </span>
      </div>
    </motion.div>
  )
}

type DiagStatus = 'checking' | 'online' | 'offline'

export default function StatusCards(): React.JSX.Element {
  const { backendStatus, groqStatus } = useAppStore()

  const [voiceStatus, setVoiceStatus] = useState<DiagStatus>('checking')
  const [memoryStatus, setMemoryStatus] = useState<DiagStatus>('checking')
  const [agentStatus, setAgentStatus] = useState<DiagStatus>('checking')
  const [browserStatus, setBrowserStatus] = useState<DiagStatus>('checking')
  const [voiceDetail, setVoiceDetail] = useState('Whisper + Piper TTS')
  const [memoryDetail, setMemoryDetail] = useState('SQLite conversation store')

  useEffect(() => {
    if (backendStatus !== 'online') {
      setVoiceStatus('offline')
      setMemoryStatus('offline')
      setAgentStatus('offline')
      setBrowserStatus('offline')
      return
    }

    fetch(`${BASE}/health/diagnostics`)
      .then(r => r.json())
      .then(data => {
        const s = data.services || {}
        setVoiceStatus(s.voice?.status === 'online' ? 'online' : 'offline')
        setVoiceDetail(
          s.voice?.tts_available
            ? `TTS: pyttsx3 · Whisper: ${s.voice?.whisper_available ? 'ready' : 'not installed'}`
            : 'TTS unavailable'
        )
        setMemoryStatus(s.memory?.status === 'online' ? 'online' : 'offline')
        setMemoryDetail(s.memory?.detail || 'SQLite conversation store')
        setAgentStatus(s.automation?.status === 'online' ? 'online' : 'offline')
        setBrowserStatus(s.browser?.status === 'online' ? 'online' : 'offline')
      })
      .catch(() => {
        setVoiceStatus('offline')
        setMemoryStatus('offline')
        setAgentStatus('offline')
        setBrowserStatus('offline')
      })
  }, [backendStatus])

  const services: ServiceCard[] = [
    { label: 'Backend API', icon: Server, status: backendStatus, description: 'FastAPI · port 8000' },
    { label: 'Groq AI', icon: Zap, status: groqStatus, description: 'LLM inference engine' },
    { label: 'Voice Module', icon: Mic, status: voiceStatus, description: voiceDetail },
    { label: 'Memory', icon: Brain, status: memoryStatus, description: memoryDetail },
    { label: 'AI Agent', icon: Bot, status: agentStatus, description: 'Task automation engine' },
    { label: 'Browser', icon: Globe, status: browserStatus, description: 'Playwright automation' }
  ]

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5 flex-shrink-0">
        <Server size={12} className="text-blue-400" />
        <span className="text-xs font-medium text-gray-300">System Services</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
        {services.map((s, i) => (
          <Card key={s.label} service={s} index={i} />
        ))}
      </div>
    </div>
  )
}

