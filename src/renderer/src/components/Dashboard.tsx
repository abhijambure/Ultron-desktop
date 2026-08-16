import { motion, AnimatePresence } from 'framer-motion'
import Sidebar from './Sidebar'
import Header from './Header'
import ChatInterface from './ChatInterface'
import ConversationSidebar from './ConversationSidebar'
import SystemMonitor from './SystemMonitor'
import ToastContainer from './ToastContainer'
import ConfirmationDialog from './ConfirmationDialog'
import AgentStatusPanel from './AgentStatusPanel'
import { useAppStore, type View } from '../store/useAppStore'

// Views
import AutomationView from './views/AutomationView'
import FilesView from './views/FilesView'
import VoiceView from './views/VoiceView'
import BrowserView from './views/BrowserView'
import DocumentsView from './views/DocumentsView'
import CodeView from './views/CodeView'
import MemoryView from './views/MemoryView'
import PluginsView from './views/PluginsView'
import SettingsView from './views/SettingsView'

function MainContent({ view }: { view: View }): React.JSX.Element {
  if (view === 'chat') {
    return (
      <div className="flex flex-1 min-w-0 h-full overflow-hidden">
        <div className="w-52 flex-shrink-0 border-r border-white/5 overflow-hidden">
          <ConversationSidebar />
        </div>
        <div className="flex-1 min-w-0 border-r border-white/5 overflow-hidden">
          <ChatInterface />
        </div>
        <AgentStatusPanel />
        <SystemMonitor />
      </div>
    )
  }

  const VIEW_MAP: Partial<Record<View, React.JSX.Element>> = {
    automation: <AutomationView />,
    files:      <FilesView />,
    voice:      <VoiceView />,
    browser:    <BrowserView />,
    documents:  <DocumentsView />,
    code:       <CodeView />,
    memory:     <MemoryView />,
    plugins:    <PluginsView />,
    settings:   <SettingsView />,
  }

  const el = VIEW_MAP[view]
  if (el) {
    return (
      <div className="flex flex-1 min-w-0 h-full overflow-hidden">
        <div className="flex-1 min-w-0 overflow-hidden">{el}</div>
        <AgentStatusPanel />
        <SystemMonitor />
      </div>
    )
  }

  return <div className="flex-1 flex items-center justify-center text-gray-600 text-sm">Unknown view</div>
}

export default function Dashboard(): React.JSX.Element {
  const { activeView, currentConfirmation, respondToConfirmation, cancelConfirmation } = useAppStore()

  return (
    <motion.div
      className="flex h-screen w-screen overflow-hidden bg-navy-950"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      {/* Background grid */}
      <div className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage: 'linear-gradient(rgba(59,130,246,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.04) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <Sidebar />

      <div className="flex flex-col flex-1 min-w-0 relative overflow-hidden">
        <Header />
        <div className="flex flex-1 min-h-0 relative overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              className="absolute inset-0 flex overflow-hidden"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15, ease: 'easeInOut' }}
            >
              <MainContent view={activeView} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <ToastContainer />

      {/* Global Confirmation Dialog */}
      <AnimatePresence>
        {currentConfirmation && (
          <ConfirmationDialog
            request={currentConfirmation}
            onConfirm={respondToConfirmation}
            onCancel={cancelConfirmation}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}


