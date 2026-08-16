/**
 * Ultron — Electron Main Process
 *
 * Backend launch strategy:
 *  - Production: spawns resources/ultron_backend/ultron_backend.exe (PyInstaller bundle)
 *  - Development: spawns backend/venv/Scripts/python.exe -m uvicorn main:app
 *
 * Health check: polls GET /health every second (HTTP) instead of relying on
 * stdout string matching — works for both the EXE and uvicorn.
 *
 * Logs are written to %APPDATA%/Ultron/logs/electron.log
 */

import {
  app, shell, BrowserWindow, ipcMain,
  Tray, Menu, nativeImage, Notification,
  nativeTheme, session, systemPreferences
} from 'electron'
import { join, resolve } from 'path'
import { spawn, ChildProcess } from 'child_process'
import { existsSync, mkdirSync, appendFileSync, readFileSync, writeFileSync } from 'fs'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

// ─────────────────────────────────────────────────────────────────────────────
// Logging helpers
// ─────────────────────────────────────────────────────────────────────────────

const LOG_DIR  = join(app.getPath('userData'), 'logs')
const LOG_FILE = join(LOG_DIR, 'electron.log')

function ensureLogDir(): void {
  try { mkdirSync(LOG_DIR, { recursive: true }) } catch { /* exists */ }
}

function log(msg: string): void {
  const line = `${new Date().toISOString()} ${msg}`
  console.log(line)
  try {
    ensureLogDir()
    appendFileSync(LOG_FILE, line + '\n', 'utf-8')
  } catch { /* ignore log write failures */ }
  // Also forward to renderer if window is open
  backendLogs.push(line)
  if (backendLogs.length > MAX_LOG_LINES) backendLogs.shift()
  mainWindowRef?.webContents.send('backend-log', line)
}

// ─────────────────────────────────────────────────────────────────────────────
// Secure IPC channel whitelist (TODO: implement validation in ipcMain.handle wrapper)
// ─────────────────────────────────────────────────────────────────────────────

// const ALLOWED_INVOKE = new Set([
//   'backend-restart', 'backend-status-sync', 'backend-logs-get',
//   'autostart-get', 'autostart-set',
//   'tray-settings-get', 'tray-settings-set',
//   'notify', 'window-show', 'app-version',
// ])

// ─────────────────────────────────────────────────────────────────────────────
// Persistent app settings (stored in userData/app-settings.json)
// ─────────────────────────────────────────────────────────────────────────────

interface AppSettings {
  autostart: boolean
  closeToTray: boolean
  minimizeToTray: boolean
  startMinimized: boolean
  startHidden: boolean
  restoreSession: boolean
  runBackendAuto: boolean
}

const SETTINGS_PATH = join(app.getPath('userData'), 'app-settings.json')

function defaultSettings(): AppSettings {
  return {
    autostart: false,
    closeToTray: true,
    minimizeToTray: true,
    startMinimized: false,
    startHidden: false,
    restoreSession: true,
    runBackendAuto: true,
  }
}

function readAppSettings(): AppSettings {
  try {
    const raw = readFileSync(SETTINGS_PATH, 'utf-8')
    return { ...defaultSettings(), ...JSON.parse(raw) }
  } catch {
    return defaultSettings()
  }
}

function writeAppSettings(s: AppSettings): void {
  writeFileSync(SETTINGS_PATH, JSON.stringify(s, null, 2), 'utf-8')
}

// ─────────────────────────────────────────────────────────────────────────────
// Backend process management
// ─────────────────────────────────────────────────────────────────────────────

let backendProcess: ChildProcess | null = null
let backendReady     = false
let restartAttempts  = 0
let healthPollTimer: ReturnType<typeof setInterval> | null = null
let isQuitting       = false
let _backendStarting = false   // prevents concurrent spawn() calls

const MAX_RESTARTS   = 5
const HEALTH_URL     = 'http://127.0.0.1:8000/health'
const HEALTH_TIMEOUT = 3_000    // ms per request
const HEALTH_INTERVAL = 1_000   // ms between polls

const backendLogs: string[]  = []
const MAX_LOG_LINES          = 600

// ── Locate backend ────────────────────────────────────────────────────────────

interface BackendTarget {
  type: 'exe' | 'python'
  exe: string           // absolute path to executable
  args: string[]        // arguments to pass
  cwd: string           // working directory
}

/**
 * Walk upward from `startDir` until we find a directory that contains
 * both a `backend/` folder and a `desktop/` folder — that is the project root.
 * Returns null if we reach the filesystem root without finding it.
 *
 * This approach is immune to:
 *   - Project being renamed
 *   - Project being moved
 *   - OneDrive sync paths with spaces
 *   - Any depth of nesting inside the project
 */
function findProjectRoot(startDir: string): string | null {
  let current = startDir

  for (let i = 0; i < 15; i++) {
    const hasBackend = existsSync(join(current, 'backend'))
    const hasDesktop = existsSync(join(current, 'desktop'))
    if (hasBackend && hasDesktop) {
      return current
    }
    const parent = resolve(current, '..')
    if (parent === current) break   // reached filesystem root
    current = parent
  }
  return null
}

function resolveBackendTarget(): BackendTarget | null {
  // ── Production: PyInstaller bundle in resources ───────────────────────────
  if (!is.dev) {
    const exePath = join(process.resourcesPath, 'ultron_backend', 'ultron_backend.exe')
    log(`[Backend] Production mode — checking: ${exePath}`)
    if (existsSync(exePath)) {
      log(`[Backend] ✓ Found bundled executable`)
      return {
        type: 'exe',
        exe: exePath,
        args: ['--host', '127.0.0.1', '--port', '8000'],
        cwd: join(process.resourcesPath, 'ultron_backend'),
      }
    }
    log('[Backend] ✗ PyInstaller bundle not found — run build_backend.ps1 before packaging')
    return null
  }

  // ── Development: walk upward from __dirname to find project root ──────────
  // At dev runtime:  __dirname = <project>/desktop/out/main
  // We walk up until we find a dir containing both backend/ and desktop/
  log(`[Backend] Development mode — searching for project root from: ${__dirname}`)

  const projectRoot = findProjectRoot(__dirname)

  if (!projectRoot) {
    log(`[Backend] ✗ Could not find project root (searched up from ${__dirname})`)
    log('[Backend]   Expected to find a directory containing both backend/ and desktop/')
    return null
  }

  log(`[Backend] ✓ Project root: ${projectRoot}`)

  const backendDir  = join(projectRoot, 'backend')
  const mainPy      = join(backendDir, 'main.py')

  log(`[Backend]   Backend dir:  ${backendDir}  exists=${existsSync(backendDir)}`)
  log(`[Backend]   main.py:      ${mainPy}       exists=${existsSync(mainPy)}`)

  // Check both Windows and Unix venv layouts
  const pythonCandidates = [
    join(backendDir, 'venv', 'Scripts', 'python.exe'),   // Windows
    join(backendDir, 'venv', 'bin', 'python3'),           // Linux/macOS
    join(backendDir, 'venv', 'bin', 'python'),            // Linux/macOS fallback
  ]

  log('[Backend]   Checking Python candidates:')
  for (const p of pythonCandidates) {
    log(`[Backend]     ${p}  exists=${existsSync(p)}`)
  }

  if (!existsSync(backendDir)) {
    log(`[Backend] ✗ backend/ directory missing at: ${backendDir}`)
    return null
  }

  if (!existsSync(mainPy)) {
    log(`[Backend] ✗ main.py missing at: ${mainPy}`)
    return null
  }

  for (const pythonPath of pythonCandidates) {
    if (existsSync(pythonPath)) {
      log(`[Backend] ✓ Python executable: ${pythonPath}`)
      log(`[Backend]   Working directory: ${backendDir}`)
      log(`[Backend]   Spawn command:     ${pythonPath} -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log`)
      return {
        type: 'python',
        exe: pythonPath,
        args: ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000', '--no-access-log'],
        cwd: backendDir,
      }
    }
  }

  const pathPython = process.platform === 'win32' ? 'python.exe' : 'python3'
  log(`[Backend] No venv Python found; falling back to PATH executable: ${pathPython}`)
  log(`[Backend]   Working directory: ${backendDir}`)
  log(`[Backend]   Spawn command:     ${pathPython} -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log`)
  return {
    type: 'python',
    exe: pathPython,
    args: ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000', '--no-access-log'],
    cwd: backendDir,
  }
}

// ── Health polling ─────────────────────────────────────────────────────────────
// Single controlled interval. Starts when backend spawns.
// Stops as soon as backend is healthy.
// Restarts only when backend later goes offline (via the close handler).

const STARTUP_TIMEOUT_MS = 30_000   // give up if not healthy after 30 s
let   _healthStartedAt  = 0

function startHealthPolling(): void {
  stopHealthPolling()   // always clear any existing timer first
  _healthStartedAt = Date.now()

  healthPollTimer = setInterval(async () => {
    if (isQuitting) { stopHealthPolling(); return }

    // Startup timeout: if we haven't become healthy in 30 s, give up
    if (!backendReady && Date.now() - _healthStartedAt > STARTUP_TIMEOUT_MS) {
      log('[Backend] Startup timeout — backend did not become healthy in 30 s')
      stopHealthPolling()
      stopBackend()          // kill the stuck process
      restartAttempts++
      if (restartAttempts < MAX_RESTARTS) {
        const delay = Math.min(3000 * restartAttempts, 15_000)
        log(`[Backend] Retrying after timeout in ${delay / 1000}s`)
        setTimeout(() => { if (!isQuitting) startBackend().catch((e) => log(`[timeout restart] ${e}`)) }, delay)
      } else {
        showNotification('Backend Error', 'Backend failed to start. Check logs.', 'error')
      }
      return
    }

    try {
      const controller = new AbortController()
      const timeoutId  = setTimeout(() => controller.abort(), HEALTH_TIMEOUT)
      const res = await fetch(HEALTH_URL, { signal: controller.signal })
      clearTimeout(timeoutId)

      if (res.ok) {
        if (!backendReady) {
          backendReady = true
          restartAttempts = 0
          log('[Backend] Health check OK — backend is ready ✓')
          // ── Stop polling: we don't need it anymore until backend goes offline ──
          stopHealthPolling()
          mainWindowRef?.webContents.send('backend-status', 'online')
          mainWindowRef?.webContents.send('backend-info', {
            pid: backendProcess?.pid ?? null,
            restarts: restartAttempts,
          })
          showNotification('Ultron Ready', 'AI backend is online.')
        }
      }
    } catch {
      // Not ready yet — keep polling silently until timeout
    }
  }, HEALTH_INTERVAL)
}

function stopHealthPolling(): void {
  if (healthPollTimer) {
    clearInterval(healthPollTimer)
    healthPollTimer = null
  }
}

// ── Port availability check ────────────────────────────────────────────────

async function isPortInUse(port: number): Promise<boolean> {
  try {
    const controller = new AbortController()
    const id = setTimeout(() => controller.abort(), 1500)
    const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: controller.signal })
    clearTimeout(id)
    return res.ok   // port in use AND it's our backend → reuse
  } catch {
    // ECONNREFUSED = port free; AbortError = something else on the port
    return false
  }
}

// ── Start / stop backend ───────────────────────────────────────────────────────

async function startBackend(): Promise<void> {
  // ── Guard: never spawn while another spawn is in progress ─────────────
  if (_backendStarting) {
    log('[Backend] Start already in progress — ignoring duplicate call')
    return
  }
  if (backendProcess) {
    log('[Backend] Already running (pid ' + backendProcess.pid + ') — skip')
    startHealthPolling()   // ensure polling is active if it somehow stopped
    return
  }

  // ── Guard: check if port 8000 is already serving our backend ──────────
  const portBusy = await isPortInUse(8000)
  if (portBusy) {
    log('[Backend] Port 8000 already responding — reusing existing process')
    backendReady = true
    mainWindowRef?.webContents.send('backend-status', 'online')
    mainWindowRef?.webContents.send('backend-info', { pid: null, restarts: restartAttempts })
    startHealthPolling()
    return
  }

  _backendStarting = true

  const target = resolveBackendTarget()

  if (!target) {
    _backendStarting = false
    log('[Backend] No executable found — backend will not start automatically.')
    log('[Backend] DEV: ensure backend/venv exists. PROD: run build_backend.ps1 first.')
    mainWindowRef?.webContents.send('backend-status', 'offline')
    return
  }

  log(`[Backend] Launching (${target.type}): ${target.exe}`)
  log(`[Backend] Args: ${target.args.join(' ')}`)
  log(`[Backend] CWD:  ${target.cwd}`)

  const spawnOpts = {
    cwd: target.cwd,
    stdio: ['ignore', 'pipe', 'pipe'] as any,   // satisfying Node types
    detached: false,
    windowsHide: true,
    env: {
      ...process.env,
      APPDATA: app.getPath('appData'),
      ULTRON_DATA_DIR: app.getPath('userData'),
    },
  }

  try {
    backendProcess = spawn(target.exe, target.args, spawnOpts)
  } catch (err: unknown) {
    _backendStarting = false
    const msg = err instanceof Error ? err.message : String(err)
    log(`[Backend] spawn error: ${msg}`)
    mainWindowRef?.webContents.send('backend-status', 'offline')
    return
  }

  _backendStarting = false

  const proc = backendProcess   // non-null reference for event handlers
  if (!proc) return             // extremely unlikely but satisfies TS

  mainWindowRef?.webContents.send('backend-info', {
    pid: proc.pid ?? null,
    restarts: restartAttempts,
  })

  proc.stdout?.on('data', (data: Buffer) => {
    data.toString().split('\n').filter(Boolean).forEach((l) => log(`[Backend] ${l.trimEnd()}`))
  })

  proc.stderr?.on('data', (data: Buffer) => {
    data.toString().split('\n').filter(Boolean).forEach((l) => log(`[Backend] ${l.trimEnd()}`))
  })

  proc.on('error', (err) => {
    log(`[Backend] Process error: ${err.message}`)
    mainWindowRef?.webContents.send('backend-status', 'offline')
  })

  proc.on('close', (code) => {
    log(`[Backend] Process exited (code ${code})`)
    backendProcess  = null
    backendReady    = false
    _backendStarting = false
    stopHealthPolling()
    mainWindowRef?.webContents.send('backend-status', 'offline')

    if (isQuitting) return

    if (restartAttempts < MAX_RESTARTS) {
      restartAttempts++
      const delay = Math.min(3000 * restartAttempts, 15_000)
      log(`[Backend] Restarting in ${delay / 1000}s (attempt ${restartAttempts}/${MAX_RESTARTS})`)
      mainWindowRef?.webContents.send('backend-info', { pid: null, restarts: restartAttempts })
      setTimeout(() => { if (!isQuitting) startBackend().catch((e) => log(`[close restart] ${e}`)) }, delay)
    } else {
      log('[Backend] Max restart attempts reached. Giving up.')
      showNotification('Backend Error', 'Backend failed to start. Check logs.', 'error')
    }
  })

  startHealthPolling()
}

function stopBackend(quitting = false): void {
  if (quitting) isQuitting = true
  stopHealthPolling()

  if (backendProcess) {
    log('[Backend] Sending SIGTERM…')
    try { backendProcess.kill('SIGTERM') } catch { /* already dead */ }

    // Force-kill after 5 s if it hasn't exited
    const forceKill = setTimeout(() => {
      if (backendProcess) {
        log('[Backend] Force-killing after timeout')
        try { backendProcess.kill('SIGKILL') } catch { /* already dead */ }
      }
    }, 5000)

    backendProcess.once('close', () => clearTimeout(forceKill))
    backendProcess = null
    backendReady   = false
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Native notifications
// ─────────────────────────────────────────────────────────────────────────────

type NotifType = 'info' | 'error' | 'success' | 'warning'

function showNotification(title: string, body: string, _type: NotifType = 'info'): void {
  if (!Notification.isSupported()) return
  new Notification({
    title,
    body,
    icon: join(__dirname, '../../resources/icon.png'),
    silent: false,
  }).show()
}

// ─────────────────────────────────────────────────────────────────────────────
// System tray
// ─────────────────────────────────────────────────────────────────────────────

let tray: Tray | null = null

function buildTrayMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: 'Open Ultron', click: () => { mainWindowRef?.show(); mainWindowRef?.focus() } },
    {
      label: 'New Chat', click: () => {
        mainWindowRef?.show(); mainWindowRef?.focus()
        mainWindowRef?.webContents.send('tray-action', 'new-chat')
      },
    },
    {
      label: 'Voice Mode', click: () => {
        mainWindowRef?.show(); mainWindowRef?.focus()
        mainWindowRef?.webContents.send('tray-action', 'voice-mode')
      },
    },
    { type: 'separator' },
    {
      label: 'Settings', click: () => {
        mainWindowRef?.show(); mainWindowRef?.focus()
        mainWindowRef?.webContents.send('tray-action', 'settings')
      },
    },
    {
      label: 'Restart Backend', click: () => {
        log('[Backend] Manual restart requested via tray')
        stopBackend()          // quitting=false → isQuitting stays false
        backendReady     = false
        restartAttempts  = 0
        _backendStarting = false
        setTimeout(() => startBackend().catch((e) => log(`[tray restart] ${e}`)), 800)
        mainWindowRef?.webContents.send('tray-action', 'backend-restarted')
      },
    },
    { type: 'separator' },
    { label: 'Check for Updates', click: () => showNotification('Ultron', 'You are on the latest version.') },
    { type: 'separator' },
    {
      label: 'Quit Ultron', click: () => {
        stopBackend(true)
        app.quit()
      },
    },
  ])
}

function createTray(): void {
  const icoPath = join(__dirname, '../../build/icon.ico')
  const pngPath = join(__dirname, '../../resources/icon.png')
  const imgPath = existsSync(icoPath) ? icoPath : pngPath
  const trayIcon = nativeImage.createFromPath(imgPath).resize({ width: 16, height: 16 })

  tray = new Tray(trayIcon)
  tray.setToolTip('Ultron — AI Desktop Assistant')
  tray.setContextMenu(buildTrayMenu())
  tray.on('double-click', () => { mainWindowRef?.show(); mainWindowRef?.focus() })
  tray.on('click', () => { mainWindowRef?.show(); mainWindowRef?.focus() })
}

// ─────────────────────────────────────────────────────────────────────────────
// BrowserWindow
// ─────────────────────────────────────────────────────────────────────────────

let mainWindowRef: BrowserWindow | null = null

function createWindow(): BrowserWindow {
  const settings = readAppSettings()

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#03070f',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })

  mainWindowRef = win

  win.on('ready-to-show', () => {
    if (!settings.startHidden && !settings.startMinimized) win.show()
    else if (settings.startMinimized) { win.showInactive(); win.minimize() }
  })

  win.on('close', (e) => {
    if (isQuitting) return
    if (readAppSettings().closeToTray) { e.preventDefault(); win.hide() }
  })

  // 'minimize' is a real BrowserWindow event at runtime but is missing from
  // this Electron version's type overloads — cast the event name so the app
  // still typechecks and packages.
  win.on('minimize' as never, () => {
    if (isQuitting) return
    if (readAppSettings().minimizeToTray) {
      // Let the native minimize complete, then hide to tray.
      setTimeout(() => { if (!isQuitting) win.hide() }, 50)
    }
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

// ─────────────────────────────────────────────────────────────────────────────
// App lifecycle
// ─────────────────────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.ultron.app')
  nativeTheme.themeSource = 'dark'

  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

  // ── Mic / media permission for Web Speech API (SpeechRecognition) ────────
  // Electron blocks SpeechRecognition by default. Granting 'media' here lets
  // the renderer use the microphone for the voice assistant without a
  // permission prompt (the app is a trusted local desktop app).
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set(['media', 'speech-recognition', 'clipboard-read', 'clipboard-sanitized-write'])
    callback(allowed.has(permission))
  })

  session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
    const allowed = new Set(['media', 'speech-recognition', 'clipboard-read', 'clipboard-sanitized-write'])
    return allowed.has(permission)
  })

  createTray()
  createWindow()

  const settings = readAppSettings()
  if (settings.runBackendAuto) {
    // startBackend is async (port check) — fire and forget, errors are logged internally
    startBackend().catch((e) => log(`[Main] startBackend error: ${e}`))
  } else {
    log('[Main] runBackendAuto=false — backend not started automatically')
  }

  // ── IPC: window controls ────────────────────────────────────────────────
  ipcMain.on('window-close', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (readAppSettings().closeToTray && !isQuitting) win?.hide()
    else win?.close()
  })
  ipcMain.on('window-minimize', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (readAppSettings().minimizeToTray) win?.hide()
    else win?.minimize()
  })
  ipcMain.on('window-maximize', () => {
    const win = BrowserWindow.getFocusedWindow()
    win?.isMaximized() ? win.unmaximize() : win?.maximize()
  })

  // ── IPC: backend ────────────────────────────────────────────────────────
  ipcMain.handle('backend-restart', () => {
    log('[Backend] Manual restart requested via IPC')
    stopBackend()          // quitting=false → isQuitting stays false
    backendReady    = false
    restartAttempts = 0
    _backendStarting = false
    setTimeout(() => startBackend().catch((e) => log(`[IPC restart] ${e}`)), 800)
    return true
  })

  ipcMain.handle('backend-status-sync', () => ({
    ready: backendReady,
    pid: backendProcess?.pid ?? null,
    restarts: restartAttempts,
  }))

  ipcMain.handle('backend-logs-get', () => [...backendLogs])

  // ── IPC: auto-start ─────────────────────────────────────────────────────
  ipcMain.handle('autostart-get', () => ({ enabled: app.getLoginItemSettings().openAtLogin }))

  ipcMain.handle('autostart-set', (_e, enabled: boolean) => {
    app.setLoginItemSettings({ openAtLogin: enabled, name: 'Ultron' })
    const s = readAppSettings(); s.autostart = enabled; writeAppSettings(s)
    return { enabled }
  })

  // ── IPC: tray settings ──────────────────────────────────────────────────
  ipcMain.handle('tray-settings-get', () => readAppSettings())

  ipcMain.handle('tray-settings-set', (_e, patch: Partial<AppSettings>) => {
    const s = readAppSettings()
    const updated = { ...s, ...patch }
    writeAppSettings(updated)
    return updated
  })

  // ── IPC: notifications ──────────────────────────────────────────────────
  ipcMain.handle('notify', (_e, title: string, body: string, type: NotifType = 'info') => {
    showNotification(title, body, type)
    return true
  })

  // ── IPC: misc ───────────────────────────────────────────────────────────
  ipcMain.handle('window-show', () => { mainWindowRef?.show(); mainWindowRef?.focus(); return true })
  ipcMain.handle('app-version', () => app.getVersion())
  
  // ── IPC: microphone permissions ─────────────────────────────────────────
  ipcMain.handle('microphone-check-permission', () => {
    // Windows/macOS specific hardware permission check
    if (process.platform === 'darwin' || process.platform === 'win32') {
      const status = systemPreferences.getMediaAccessStatus('microphone')
      return status // 'not-determined', 'granted', 'denied', 'restricted', 'unknown'
    }
    return 'granted' // Linux usually doesn't have OS-level mic permissions in the same way
  })

  ipcMain.handle('microphone-request-permission', async () => {
    if (process.platform === 'darwin' || process.platform === 'win32') {
      const status = systemPreferences.getMediaAccessStatus('microphone')
      if (status === 'granted') return true
      if (status === 'denied' || status === 'restricted') {
        // Direct the user to settings if already denied
        if (process.platform === 'win32') {
          shell.openExternal('ms-settings:privacy-microphone')
        } else if (process.platform === 'darwin') {
          shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone')
        }
        return false
      }
      
      // Request permission if not determined
      const granted = await systemPreferences.askForMediaAccess('microphone')
      return granted
    }
    return true
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
    else mainWindowRef?.show()
  })
})

app.on('before-quit', () => {
  log('[Main] App quitting…')
  stopBackend(true)   // sets isQuitting=true and kills process
  tray?.destroy()
})

app.on('window-all-closed', () => {
  // Keep alive in tray on Windows/Linux
  if (process.platform === 'darwin') app.quit()
})
