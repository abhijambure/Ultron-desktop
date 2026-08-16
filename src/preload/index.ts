import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// ── Allowed channels (mirrored from main whitelist) ───────────────────────────
const INVOKE_CHANNELS = [
  'backend-restart', 'backend-status-sync', 'backend-logs-get',
  'autostart-get', 'autostart-set',
  'tray-settings-get', 'tray-settings-set',
  'notify', 'window-show', 'app-version',
  'microphone-check-permission', 'microphone-request-permission'
] as const

const ON_CHANNELS = [
  'backend-status', 'backend-log', 'backend-info', 'tray-action',
] as const

type InvokeChannel = typeof INVOKE_CHANNELS[number]
type OnChannel = typeof ON_CHANNELS[number]

function safeInvoke<T>(channel: InvokeChannel, ...args: unknown[]): Promise<T> {
  if (!(INVOKE_CHANNELS as readonly string[]).includes(channel)) {
    return Promise.reject(new Error(`Blocked IPC channel: ${channel}`))
  }
  return ipcRenderer.invoke(channel, ...args) as Promise<T>
}

function safeOn(channel: OnChannel, cb: (...args: unknown[]) => void): () => void {
  const handler = (_: Electron.IpcRendererEvent, ...args: unknown[]): void => cb(...args)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

// ── Ultron API surface ────────────────────────────────────────────────────────
const ultronAPI = {
  // Backend
  restartBackend: () => safeInvoke<boolean>('backend-restart'),
  getBackendStatus: () => safeInvoke<{ ready: boolean; pid: number | null; restarts: number }>('backend-status-sync'),
  getBackendLogs: () => safeInvoke<string[]>('backend-logs-get'),

  // Status events (push from main → renderer)
  onBackendStatus: (cb: (status: string) => void) =>
    safeOn('backend-status', (s) => cb(s as string)),
  onBackendLog: (cb: (line: string) => void) =>
    safeOn('backend-log', (l) => cb(l as string)),
  onBackendInfo: (cb: (info: { pid: number | null; restarts: number }) => void) =>
    safeOn('backend-info', (i) => cb(i as { pid: number | null; restarts: number })),

  // Tray actions (main → renderer: new-chat, voice-mode, settings, backend-restarted)
  onTrayAction: (cb: (action: string) => void) =>
    safeOn('tray-action', (a) => cb(a as string)),

  // Auto-start
  getAutostart: () => safeInvoke<{ enabled: boolean }>('autostart-get'),
  setAutostart: (enabled: boolean) => safeInvoke<{ enabled: boolean }>('autostart-set', enabled),

  // Tray / startup settings
  getTraySettings: () => safeInvoke<{
    autostart: boolean; closeToTray: boolean; minimizeToTray: boolean
    startMinimized: boolean; startHidden: boolean; restoreSession: boolean
    runBackendAuto: boolean
  }>('tray-settings-get'),
  setTraySettings: (patch: Record<string, boolean>) =>
    safeInvoke('tray-settings-set', patch),

  // Native notifications
  notify: (title: string, body: string, type?: string) =>
    safeInvoke<boolean>('notify', title, body, type ?? 'info'),

  // Window
  showWindow: () => safeInvoke<boolean>('window-show'),
  appVersion: () => safeInvoke<string>('app-version'),

  // Microphone
  checkMicrophonePermission: () => safeInvoke<string>('microphone-check-permission'),
  requestMicrophonePermission: () => safeInvoke<boolean>('microphone-request-permission'),
}

// ── Expose via contextBridge ──────────────────────────────────────────────────
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('ultron', ultronAPI)
  } catch (err) {
    console.error('[preload]', err)
  }
} else {
  // @ts-ignore (fallback for non-sandboxed dev contexts)
  window.electron = electronAPI
  // @ts-ignore
  window.ultron = ultronAPI
}
