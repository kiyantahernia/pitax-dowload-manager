import { BrowserWindow, ipcMain, app } from 'electron'
import * as crypto from 'node:crypto'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { IPC } from '../shared/constants'
import { sanitizeFileName } from './security'

export interface DownloadInfoPayload {
  url: string
  fileName?: string
  fileSize?: number
  mime?: string
  referrer?: string
  headers?: Record<string, string>
}

/**
 * Enforce strict navigation & popup blocking on any Electron BrowserWindow.
 */
export function hardenWindowNavigation(win: BrowserWindow): void {
  const rendererBaseUrl = process.env.ELECTRON_RENDERER_URL
    ? new URL(process.env.ELECTRON_RENDERER_URL).origin
    : pathToFileURL(path.join(__dirname, '../renderer/index.html')).toString()

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  win.webContents.on('will-navigate', (event, targetUrl) => {
    try {
      if (process.env.ELECTRON_RENDERER_URL) {
        if (new URL(targetUrl).origin !== rendererBaseUrl) {
          event.preventDefault()
        }
      } else {
        const baseTarget = targetUrl.split('?')[0].split('#')[0]
        if (baseTarget.toLowerCase() !== rendererBaseUrl.toLowerCase()) {
          event.preventDefault()
        }
      }
    } catch {
      event.preventDefault()
    }
  })
}

export function getDefaultWebPreferences(): Electron.WebPreferences {
  return {
    preload: path.join(__dirname, '../preload/index.js'),
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    devTools: !app.isPackaged,
  }
}

export class WindowManager {
  private mainWindow: BrowserWindow | null = null
  private activeInfoWindows: Set<BrowserWindow> = new Set()
  private activeProgressWindows: Map<string, BrowserWindow> = new Map()
  private activeCompleteWindows: Set<BrowserWindow> = new Set()
  private pendingInfoPayloads: Map<string, DownloadInfoPayload> = new Map()

  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow
  }

  private getAppUrl(queryParams: Record<string, string>): string {
    const searchParams = new URLSearchParams(queryParams).toString()
    if (process.env.ELECTRON_RENDERER_URL) {
      return `${process.env.ELECTRON_RENDERER_URL}?${searchParams}`
    } else {
      const htmlPath = path.join(__dirname, '../renderer/index.html')
      return `${pathToFileURL(htmlPath).toString()}?${searchParams}`
    }
  }

  /**
   * Opens the compact horizontal rectangle "Download File Info" window.
   * Sensitive headers/cookies remain in main-process memory keyed by reqId.
   * Does NOT open the main window!
   */
  openDownloadInfoWindow(data: DownloadInfoPayload): BrowserWindow {
    const reqId = crypto.randomUUID()
    this.pendingInfoPayloads.set(reqId, data)

    const win = new BrowserWindow({
      width: 600,
      height: 245,
      minWidth: 560,
      minHeight: 235,
      maxWidth: 720,
      maxHeight: 320,
      resizable: false,
      frame: false,
      alwaysOnTop: true,
      center: true,
      backgroundColor: '#09090b',
      show: false,
      title: 'Download File Info',
      webPreferences: getDefaultWebPreferences(),
    })

    hardenWindowNavigation(win)

    const targetUrl = this.getAppUrl({
      window: 'download-info',
      reqId,
      url: data.url || '',
      fileName: sanitizeFileName(data.fileName, ''),
      fileSize: data.fileSize ? String(Math.max(0, Math.floor(data.fileSize))) : '0',
    })

    win.loadURL(targetUrl)

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.show()
        win.focus()
      }
    })

    // Ensure the prompt opens promptly even if renderer paint lags slightly
    setTimeout(() => {
      if (!win.isDestroyed() && !win.isVisible()) {
        win.show()
        win.focus()
      }
    }, 60)

    this.activeInfoWindows.add(win)
    win.on('closed', () => {
      this.activeInfoWindows.delete(win)
      this.pendingInfoPayloads.delete(reqId)
    })

    return win
  }

  consumeDownloadInfoPayload(reqId: string): DownloadInfoPayload | null {
    const payload = this.pendingInfoPayloads.get(reqId) || null
    if (payload) {
      this.pendingInfoPayloads.delete(reqId)
    }
    return payload
  }

  /**
   * Opens the standalone Download Progress Window.
   */
  openProgressWindow(downloadId: string): BrowserWindow {
    const existing = this.activeProgressWindows.get(downloadId)
    if (existing && !existing.isDestroyed()) {
      existing.show()
      existing.focus()
      return existing
    }

    const win = new BrowserWindow({
      width: 600,
      height: 440,
      minWidth: 540,
      minHeight: 380,
      resizable: true,
      frame: false,
      alwaysOnTop: false,
      center: true,
      backgroundColor: '#09090b',
      show: false,
      title: 'Download Progress',
      webPreferences: getDefaultWebPreferences(),
    })

    hardenWindowNavigation(win)

    const targetUrl = this.getAppUrl({
      window: 'progress',
      id: downloadId,
    })

    win.loadURL(targetUrl)

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.show()
        win.focus()
      }
    })

    this.activeProgressWindows.set(downloadId, win)
    win.on('closed', () => {
      this.activeProgressWindows.delete(downloadId)
    })

    return win
  }

  /**
   * Closes the progress window for a specific download (e.g. when completed).
   */
  closeProgressWindow(downloadId: string): void {
    const win = this.activeProgressWindows.get(downloadId)
    if (win && !win.isDestroyed()) {
      win.close()
    }
    this.activeProgressWindows.delete(downloadId)
  }

  /**
   * Opens the standalone "Download Complete" dialog window.
   */
  openDownloadCompleteWindow(data: {
    downloadId: string
    fileName: string
    filePath: string
    fileSize: number
  }): BrowserWindow {
    const win = new BrowserWindow({
      width: 420,
      height: 230,
      minWidth: 380,
      minHeight: 200,
      maxWidth: 500,
      maxHeight: 280,
      resizable: false,
      frame: false,
      alwaysOnTop: true,
      center: true,
      backgroundColor: '#09090b',
      show: false,
      title: 'Download Complete',
      webPreferences: getDefaultWebPreferences(),
    })

    hardenWindowNavigation(win)

    const targetUrl = this.getAppUrl({
      window: 'download-complete',
      id: data.downloadId,
      fileName: data.fileName,
      filePath: data.filePath,
      fileSize: String(data.fileSize),
    })

    win.loadURL(targetUrl)

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.show()
        win.focus()
      }
    })

    this.activeCompleteWindows.add(win)
    win.on('closed', () => {
      this.activeCompleteWindows.delete(win)
    })

    return win
  }

  /**
   * Broadcasts IPC events to main window and all active standalone windows.
   */
  broadcastToAllWindows(channel: string, data: any): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, data)
    }

    for (const [, win] of this.activeProgressWindows) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, data)
      }
    }

    for (const win of this.activeInfoWindows) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, data)
      }
    }

    for (const win of this.activeCompleteWindows) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, data)
      }
    }
  }

  registerIpc(): void {
    ipcMain.handle(IPC.WINDOW_GET_INFO_DATA, (_event, reqId: string) => {
      if (typeof reqId !== 'string') return null
      return this.consumeDownloadInfoPayload(reqId)
    })
  }
}

export const windowManager = new WindowManager()
