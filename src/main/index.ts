import { app, BrowserWindow, session } from 'electron'
import * as path from 'node:path'
import { DownloadManager } from './engine/download-manager'
import { DownloadStore, SettingsStore } from './store'
import { ClipboardMonitor } from './clipboard-monitor'
import { TrayManager } from './tray'
import { registerIpcHandlers } from './ipc-handlers'
import { IntegrationServer } from './server'
import {
  getDefaultWebPreferences,
  hardenWindowNavigation,
  windowManager,
} from './window-manager'

let downloadStore: DownloadStore
let settingsStore: SettingsStore

let downloadManager: DownloadManager
let clipboardMonitor: ClipboardMonitor
let trayManager: TrayManager
let integrationServer: IntegrationServer
let mainWindow: BrowserWindow
let isQuitting = false

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#09090b',
    show: false,
    webPreferences: getDefaultWebPreferences(),
  })

  hardenWindowNavigation(win)

  win.once('ready-to-show', () => {
    const settings = settingsStore.get()
    if (!settings.startMinimized) {
      win.show()
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  return win
}

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return

  // Deny unnecessary browser permissions (camera, microphone, geolocation, etc.)
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })

  // Initialize stores
  downloadStore = new DownloadStore()
  settingsStore = new SettingsStore()
  const settings = settingsStore.get()

  // Initialize download manager
  downloadManager = new DownloadManager(downloadStore, settingsStore)

  // Initialize clipboard monitor
  clipboardMonitor = new ClipboardMonitor(settings.clipboardMonitor)

  // Initialize tray manager
  trayManager = new TrayManager(
    () => downloadManager.pauseAll(),
    () => downloadManager.resumeAll()
  )

  // Initialize browser integration server
  integrationServer = new IntegrationServer(8989)
  integrationServer.setDownloadManager(downloadManager)

  // Create window
  mainWindow = createWindow()

  // Set up references
  downloadManager.setMainWindow(mainWindow)
  clipboardMonitor.setMainWindow(mainWindow)
  integrationServer.setMainWindow(mainWindow)
  windowManager.setMainWindow(mainWindow)

  // Register IPC handlers
  registerIpcHandlers(mainWindow, downloadManager, settingsStore, downloadStore, clipboardMonitor)

  // Initialize tray
  trayManager.init(mainWindow)

  // Start clipboard monitor (only polls when enabled)
  clipboardMonitor.start()

  // Start integration server for Chrome extension
  integrationServer.start()

  // Handle window close button
  mainWindow.on('close', (e) => {
    const currentSettings = settingsStore.get()
    if (currentSettings.minimizeToTray && !isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
})

app.on('before-quit', () => {
  isQuitting = true
  integrationServer?.stop()
  downloadManager?.destroy()
  clipboardMonitor?.stop()
  trayManager?.destroy()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createWindow()
  }
})
