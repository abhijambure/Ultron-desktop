import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  Save, Eye, EyeOff, Key, Palette, Mic, Keyboard,
  RefreshCw, CheckCircle, MonitorSmartphone, Bell, Shield, Activity
} from 'lucide-react'
import { useAppStore, GROQ_MODELS } from '../../store/useAppStore'
import { getSettings, saveSettings } from '../../lib/api'

const BASE = 'http://127.0.0.1:8000'


// ── Shared sub-components ─────────────────────────────────────────────────────

function Section({
  title, icon: Icon, children,
}: {
  title: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="glass rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2 border-b border-white/5 pb-3">
        <Icon size={14} className="text-blue-400" />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function Field({
  label, hint, children,
}: {
  label: string; hint?: string; children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-gray-300">{label}</label>
      {children}
      {hint && <p className="text-[10px] text-gray-600">{hint}</p>}
    </div>
  )
}

function Toggle({
  value, onChange, label, hint,
}: {
  value: boolean; onChange: (v: boolean) => void; label: string; hint?: string
}): React.JSX.Element {
  return (
    <label className="flex items-center justify-between cursor-pointer group">
      <div>
        <span className="text-xs text-gray-300 group-hover:text-white transition-colors">{label}</span>
        {hint && <p className="text-[10px] text-gray-600 mt-0.5">{hint}</p>}
      </div>
      <div
        className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ml-4 ${value ? 'bg-blue-500' : 'bg-gray-700'}`}
        onClick={() => onChange(!value)}
      >
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${value ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </div>
    </label>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function SettingsView(): React.JSX.Element {
  const { addToast, setSelectedModel, selectedModel, backendStatus } = useAppStore()
  const [loading, setLoading] = useState(true)
  const [saved, setSaved] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [appVersion, setAppVersion] = useState('')
  const [diagnostics, setDiagnostics] = useState<Record<string, any> | null>(null)
  const [diagLoading, setDiagLoading] = useState(false)

  // Backend-persisted settings
  const [form, setFormState] = useState<Record<string, string>>({
    groq_api_key: '',
    selected_model: selectedModel,
    system_prompt: '',
    theme: 'dark',
    language: 'en',
    voice_enabled: 'false',
    wake_word: 'hey ultron',
    shortcut_chat: 'Ctrl+Space',
    shortcut_voice: 'Ctrl+Shift+V',
    shortcut_clear: 'Ctrl+L',
    shortcut_settings: 'Ctrl+,',
  })

  // Electron-native settings (stored in userData JSON via IPC)
  const [tray, setTray] = useState({
    autostart: false,
    closeToTray: true,
    minimizeToTray: true,
    startMinimized: false,
    startHidden: false,
    restoreSession: true,
    runBackendAuto: true,
  })

  // ── Load on mount ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (backendStatus === 'online') {
      getSettings()
        .then((data) => setFormState((prev) => ({ ...prev, ...data })))
        .catch(() => addToast({ type: 'error', title: 'Failed to load settings' }))
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }

    window.ultron?.getTraySettings().then((s) => {
      if (s) setTray(s)
    }).catch(() => {})

    window.ultron?.appVersion().then((v) => setAppVersion(v)).catch(() => {})
  }, [backendStatus])

  // ── Fetch diagnostics ─────────────────────────────────────────────────────
  const fetchDiagnostics = useCallback(async () => {
    setDiagLoading(true)
    try {
      const r = await fetch(`${BASE}/health/diagnostics`)
      const data = await r.json()
      setDiagnostics(data)
    } catch {
      setDiagnostics(null)
    } finally {
      setDiagLoading(false)
    }
  }, [])

  const setField = (key: string, value: string): void =>
    setFormState((prev) => ({ ...prev, [key]: value }))

  // ── Tray / OS setting change ───────────────────────────────────────────────
  const setTrayField = useCallback(async (key: string, value: boolean): Promise<void> => {
    const updated = await window.ultron?.setTraySettings({ [key]: value }).catch(() => null)
    if (updated) setTray(updated as typeof tray)

    if (key === 'autostart') {
      await window.ultron?.setAutostart(value).catch(() => {})
      addToast({
        type: 'success',
        title: value ? 'Auto-start enabled' : 'Auto-start disabled',
        message: value
          ? 'Ultron will launch when Windows starts'
          : 'Startup entry removed',
      })
    }
  }, [addToast])

  // ── Save backend settings ──────────────────────────────────────────────────
  const handleSave = async (): Promise<void> => {
    try {
      if (backendStatus === 'online') await saveSettings(form)
      setSelectedModel(form.selected_model)
      setSaved(true)
      addToast({ type: 'success', title: 'Settings saved' })
      window.ultron?.notify('Settings Saved', 'Your preferences have been updated.', 'success')
      setTimeout(() => setSaved(false), 3000)
    } catch {
      addToast({ type: 'error', title: 'Failed to save settings' })
    }
  }

  const inputCls = 'w-full bg-navy-800 border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 outline-none focus:border-blue-500/60 transition-colors'
  const selectCls = 'w-full bg-navy-800 border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-200 outline-none focus:border-blue-500/60 transition-colors'

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500 text-sm">Loading settings…</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-white/5 flex-shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-white">Settings</h2>
          <p className="text-[11px] text-gray-500">
            Configure Ultron{appVersion ? ` · v${appVersion}` : ''}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={handleSave}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all ${
            saved
              ? 'bg-green-500/20 border border-green-500/40 text-green-400'
              : 'bg-blue-500 hover:bg-blue-400 text-white shadow-[0_0_12px_rgba(59,130,246,0.3)]'
          }`}
        >
          {saved ? <CheckCircle size={13} /> : <Save size={13} />}
          {saved ? 'Saved!' : 'Save Settings'}
        </motion.button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="max-w-2xl mx-auto grid gap-4">

          {/* ── AI Provider ── */}
          <Section title="AI Provider" icon={Key}>
            <Field label="Groq API Key" hint="Get your free key at console.groq.com">
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={form.groq_api_key}
                  onChange={(e) => setField('groq_api_key', e.target.value)}
                  placeholder="gsk_…"
                  className={`${inputCls} pr-10`}
                />
                <button
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                >
                  {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </Field>
            <Field label="Default Model">
              <select className={selectCls} value={form.selected_model}
                onChange={(e) => setField('selected_model', e.target.value)}>
                {GROQ_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </Field>
            <Field label="System Prompt" hint="Defines Ultron's personality and behavior">
              <textarea
                value={form.system_prompt}
                onChange={(e) => setField('system_prompt', e.target.value)}
                rows={3}
                className={`${inputCls} resize-none`}
                placeholder="You are Ultron, a highly capable AI desktop assistant…"
              />
            </Field>
          </Section>

          {/* ── Startup & Background ── */}
          <Section title="Startup & Background" icon={MonitorSmartphone}>
            <div className="flex flex-col gap-4">
              <Toggle
                value={tray.autostart}
                onChange={(v) => setTrayField('autostart', v)}
                label="Launch Ultron when Windows starts"
                hint="Registers with Windows startup via HKCU\\Run"
              />
              <Toggle
                value={tray.runBackendAuto}
                onChange={(v) => setTrayField('runBackendAuto', v)}
                label="Start backend automatically"
                hint="FastAPI server launches with the app"
              />
              <Toggle
                value={tray.closeToTray}
                onChange={(v) => setTrayField('closeToTray', v)}
                label="Close to system tray"
                hint="Window hides to tray instead of quitting"
              />
              <Toggle
                value={tray.minimizeToTray}
                onChange={(v) => setTrayField('minimizeToTray', v)}
                label="Minimize to system tray"
                hint="Hides to tray when minimized"
              />
              <Toggle
                value={tray.startMinimized}
                onChange={(v) => setTrayField('startMinimized', v)}
                label="Start minimized"
                hint="Window opens in minimized state on launch"
              />
              <Toggle
                value={tray.startHidden}
                onChange={(v) => setTrayField('startHidden', v)}
                label="Start hidden (tray only)"
                hint="Window does not appear until opened from tray"
              />
              <Toggle
                value={tray.restoreSession}
                onChange={(v) => setTrayField('restoreSession', v)}
                label="Restore previous session"
                hint="Reloads last conversation on startup"
              />
            </div>
          </Section>

          {/* ── Appearance ── */}
          <Section title="Appearance" icon={Palette}>
            <Field label="Theme">
              <select className={selectCls} value={form.theme}
                onChange={(e) => setField('theme', e.target.value)}>
                <option value="dark">Ultron Dark</option>
                <option value="cyber">Cyber Blue</option>
                <option value="midnight">Midnight</option>
                <option value="nebula">Purple Nebula</option>
              </select>
            </Field>
            <Field label="Language">
              <select className={selectCls} value={form.language}
                onChange={(e) => setField('language', e.target.value)}>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </Field>
          </Section>

          {/* ── Voice ── */}
          <Section title="Voice" icon={Mic}>
            <Toggle
              value={form.voice_enabled === 'true'}
              onChange={(v) => setField('voice_enabled', v ? 'true' : 'false')}
              label="Enable voice assistant"
              hint="Push-to-talk with Web Speech API + pyttsx3 TTS"
            />
            <Field label="Wake Word" hint="Phrase that activates voice mode">
              <input type="text" value={form.wake_word}
                onChange={(e) => setField('wake_word', e.target.value)}
                className={inputCls} />
            </Field>
          </Section>

          {/* ── Keyboard Shortcuts ── */}
          <Section title="Keyboard Shortcuts" icon={Keyboard}>
            {[
              { key: 'shortcut_chat',     label: 'Open Chat' },
              { key: 'shortcut_voice',    label: 'Voice Mode' },
              { key: 'shortcut_clear',    label: 'Clear Chat' },
              { key: 'shortcut_settings', label: 'Open Settings' },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between">
                <span className="text-xs text-gray-400">{label}</span>
                <input
                  type="text"
                  value={form[key] ?? ''}
                  onChange={(e) => setField(key, e.target.value)}
                  className="bg-navy-800 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-gray-200 w-40 outline-none focus:border-blue-500/60 font-mono text-center"
                />
              </div>
            ))}
          </Section>

          {/* ── Security ── */}
          <Section title="Security" icon={Shield}>
            <div className="flex flex-col gap-2 text-xs">
              {[
                { label: 'Context Isolation',              value: 'Enabled',       ok: true },
                { label: 'Node Integration in Renderer',   value: 'Disabled',      ok: true },
                { label: 'Web Security',                   value: 'Enabled',       ok: true },
                { label: 'IPC Channel Whitelist',          value: 'Active',        ok: true },
                { label: 'API Keys',                       value: 'Backend only',  ok: true },
              ].map(({ label, value, ok }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-gray-400">{label}</span>
                  <span className={ok ? 'text-green-400' : 'text-red-400'}>{value}</span>
                </div>
              ))}
            </div>
          </Section>

          {/* ── Notifications ── */}
          <Section title="Notifications" icon={Bell}>
            <button
              onClick={() =>
                window.ultron?.notify('Test Notification', 'Windows notifications are working!', 'success')
              }
              className="flex items-center gap-2 text-xs text-gray-400 hover:text-blue-400 border border-white/10 hover:border-blue-500/30 rounded-lg px-3 py-2 transition-all w-fit"
            >
              <Bell size={12} /> Send Test Notification
            </button>
            <p className="text-[10px] text-gray-600">
              Uses native Windows Notification Center via Electron.
            </p>
          </Section>

          {/* ── Backend ── */}
          <Section title="Backend" icon={RefreshCw}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">Status</span>
              <span className={backendStatus === 'online' ? 'text-green-400' : 'text-red-400'}>
                {backendStatus}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">URL</span>
              <span className="text-gray-300 font-mono">http://127.0.0.1:8000</span>
            </div>
            <button
              onClick={() =>
                window.ultron?.restartBackend().then(() =>
                  addToast({ type: 'info', title: 'Backend restarting…' })
                )
              }
              className="flex items-center gap-2 text-xs text-gray-400 hover:text-blue-400 transition-colors w-fit"
            >
              <RefreshCw size={12} /> Restart Backend
            </button>
          </Section>

          {/* ── Diagnostics ── */}
          <Section title="Diagnostics" icon={Activity}>
            <button
              onClick={fetchDiagnostics}
              disabled={backendStatus !== 'online' || diagLoading}
              className="flex items-center gap-2 text-xs text-gray-400 hover:text-blue-400 disabled:text-gray-700 disabled:cursor-not-allowed border border-white/10 hover:border-blue-500/30 rounded-lg px-3 py-2 transition-all w-fit"
            >
              <Activity size={12} className={diagLoading ? 'animate-spin' : ''} />
              {diagLoading ? 'Checking...' : 'Run System Diagnostic'}
            </button>

            {diagnostics && diagnostics.services && (
              <div className="flex flex-col gap-2 mt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Uptime</span>
                  <span className="text-gray-300 font-mono">
                    {Math.floor((diagnostics.uptime_seconds || 0) / 60)}m {(diagnostics.uptime_seconds || 0) % 60}s
                  </span>
                </div>
                {Object.entries(diagnostics.services).map(([key, svc]: [string, any]) => (
                  <div key={key} className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 capitalize">{key}</span>
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        svc.status === 'online' ? 'bg-green-400' : svc.status === 'error' ? 'bg-red-400' : 'bg-gray-600'
                      }`} />
                      <span className={`text-[11px] ${
                        svc.status === 'online' ? 'text-green-400' : svc.status === 'error' ? 'text-red-400' : 'text-gray-500'
                      }`}>
                        {svc.detail || svc.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {diagnostics === null && !diagLoading && (
              <p className="text-[10px] text-gray-600">Press the button above to run diagnostics.</p>
            )}
          </Section>

        </div>
      </div>
    </div>
  )
}
