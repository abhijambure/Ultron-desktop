import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'

interface Props {
  icon: LucideIcon
  title: string
  description: string
  phase: string
}

export default function PlaceholderView({ icon: Icon, title, description, phase }: Props): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center h-full gap-5 text-center px-8"
    >
      <div
        className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center"
        style={{ boxShadow: '0 0 30px rgba(59,130,246,0.12)' }}
      >
        <Icon size={28} className="text-blue-400" />
      </div>
      <div>
        <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
        <p className="text-sm text-gray-500 max-w-xs leading-relaxed">{description}</p>
      </div>
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-blue-500/20 bg-blue-500/5">
        <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
        <span className="text-xs text-blue-400 font-medium">{phase}</span>
      </div>
    </motion.div>
  )
}
