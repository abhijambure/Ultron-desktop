import { ElectronAPI } from '@electron-toolkit/preload'

interface AppSettings {
  autostart: boolean
  closeToTray: boolean
  minimizeToTray: boolean
  startMinimized: boolean
  startHidden: boolean
  restoreSession: boolean
  runBackendAuto: boolean
}

interface BackendInfo {
  pid: number | null
  restarts: number
}

interface UltronAPI {
  // Backend
  restartBackend: () => Promise<boolean>
  getBackendStatus: () => Promise<{ ready: boolean; pid: number | null; restarts: number }>
  getBackendLogs: () => Promise<string[]>
  onBackendStatus: (cb: (status: string) => void) => () => void
  onBackendLog: (cb: (line: string) => void) => () => void
  onBackendInfo: (cb: (info: BackendInfo) => void) => () => void

  // Tray actions from main process
  onTrayAction: (cb: (action: string) => void) => () => void

  // Windows auto-start
  getAutostart: () => Promise<{ enabled: boolean }>
  setAutostart: (enabled: boolean) => Promise<{ enabled: boolean }>

  // Tray / startup settings stored in userData
  getTraySettings: () => Promise<AppSettings>
  setTraySettings: (patch: Partial<AppSettings>) => Promise<AppSettings>

  // Native Windows notifications
  notify: (title: string, body: string, type?: string) => Promise<boolean>

  // Window helpers
  showWindow: () => Promise<boolean>
  appVersion: () => Promise<string>
}

declare global {
  interface Window {
    electron: ElectronAPI
    ultron: UltronAPI
  }
}
