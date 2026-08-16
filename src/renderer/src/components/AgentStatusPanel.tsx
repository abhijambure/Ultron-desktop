import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Bot, Brain, CheckCircle2, GitBranch, ShieldCheck } from 'lucide-react'
import { getAgentStatus, type AgentDefinition } from '../lib/api'
import { useAppStore } from '../store/useAppStore'

const accent: Record<string, string> = {
  planner: 'bg-cyan-400',
  chat: 'bg-blue-400',
  research: 'bg-emerald-400',
  browser: 'bg-sky-400',
  automation: 'bg-amber-400',
  coding: 'bg-violet-400',
  file: 'bg-teal-400',
  document: 'bg-lime-400',
  memory: 'bg-pink-400',
  vision: 'bg-indigo-400',
  system: 'bg-rose-400',
}

export default function AgentStatusPanel(): React.JSX.Element {
  const { backendStatus } = useAppStore()
  const [agents, setAgents] = useState<AgentDefinition[]>([])
  const [routerVersion, setRouterVersion] = useState('phase-11')
  const [approvalFirst, setApprovalFirst] = useState(true)

  useEffect(() => {
    if (backendStatus !== 'online') return
    getAgentStatus()
      .then((data) => {
        setAgents(data.agents)
        setRouterVersion(data.router.version)
        setApprovalFirst(data.router.approval_first)
      })
      .catch(() => {})
  }, [backendStatus])

  const visibleAgents = agents.slice(0, 11)

  return (
    <aside className="w-60 flex-shrink-0 overflow-y-auto py-3 px-3 border-l border-white/5 bg-navy-900/40">
      <div className="glass rounded-xl p-3 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain size={13} className="text-cyan-300" />
            <span className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider">Agents</span>
          </div>
          <span className="text-[9px] text-gray-600 font-mono">{routerVersion}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {visibleAgents.map((agent, index) => (
            <motion.div
              key={agent.name}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.02 }}
              className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-2 min-h-16"
              title={agent.description}
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className={`w-1.5 h-1.5 rounded-full ${accent[agent.name] ?? 'bg-gray-400'}`} />
                <span className="text-[10px] text-gray-200 font-medium truncate">
                  {agent.display_name.replace(' Agent', '')}
                </span>
              </div>
              <p className="text-[9px] leading-snug text-gray-600 line-clamp-2">
                {agent.capabilities.slice(0, 2).join(' / ')}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="glass rounded-xl p-3 flex flex-col gap-2 mt-3">
        <div className="flex items-center gap-1.5">
          <GitBranch size={11} className="text-cyan-300" />
          <span className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider">Router</span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">Collaboration</span>
          <span className="flex items-center gap-1 text-green-400"><CheckCircle2 size={10} /> Ready</span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">Approvals</span>
          <span className={approvalFirst ? 'flex items-center gap-1 text-green-400' : 'text-gray-600'}>
            <ShieldCheck size={10} /> {approvalFirst ? 'Required' : 'Off'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">State</span>
          <span className={backendStatus === 'online' ? 'text-green-400' : 'text-gray-600'}>
            {backendStatus === 'online' ? 'online' : 'offline'}
          </span>
        </div>
      </div>

      {agents.length === 0 && (
        <div className="mt-3 rounded-xl border border-white/5 bg-white/[0.03] p-3 text-center">
          <Bot size={16} className="text-gray-600 mx-auto mb-2" />
          <p className="text-[11px] text-gray-600">Agent router waiting for backend.</p>
        </div>
      )}
    </aside>
  )
}
