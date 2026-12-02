import { ipcMain, dialog, shell, BrowserWindow, app } from 'electron'
import * as path from 'node:path'
import { IPC } from '@shared/constants'
import type { AddDownloadRequest, BatchDownloadRequest, ScheduleRequest, AppSettings } from '@shared/types'
import { DownloadManager } from './engine/download-manager'
import { DownloadStore, SettingsStore } from './store'
import { ClipboardMonitor } from './clipboard-monitor'
import { windowManager } from './window-manager'
import {
  isSafeLocalFilePath,
  sanitizeDownloadUrl,
  sanitizeFileName,
  sanitizeRequestHeaders,
} from './security'

export function registerIpcHandlers(
  mainWindow: BrowserWindow,
  downloadManager: DownloadManager,
  settingsStore: SettingsStore,
  downloadStore: DownloadStore,
  clipboardMonitor?: ClipboardMonitor
): void {
  windowManager.registerIpc()

  ipcMain.handle(IPC.DOWNLOAD_ADD, async (_event, req: AddDownloadRequest) => {
    const safeUrl = sanitizeDownloadUrl(req?.url)
    if (!safeUrl) {
      throw new Error('Invalid download URL (only HTTP and HTTPS are supported)')
    }

    const sanitizedReq: AddDownloadRequest = {
      url: safeUrl,
      fileName: req.fileName ? sanitizeFileName(req.fileName, '') || undefined : undefined,
      savePath: typeof req.savePath === 'string' ? req.savePath.trim() : undefined,
      category: req.category,
      segments: typeof req.segments === 'number' ? req.segments : undefined,
      headers: sanitizeRequestHeaders(req.headers),
      startImmediately: req.startImmediately,
    }

    return downloadManager.addDownload(sanitizedReq)
  })

  ipcMain.handle(IPC.DOWNLOAD_PAUSE, async (_event, id: string) => {
    if (typeof id !== 'string' || !id) return
    await downloadManager.pauseDownload(id)
  })

  ipcMain.handle(IPC.DOWNLOAD_RESUME, async (_event, id: string) => {
    if (typeof id !== 'string' || !id) return
    await downloadManager.resumeDownload(id)
  })

  ipcMain.handle(IPC.DOWNLOAD_CANCEL, async (_event, id: string) => {
    if (typeof id !== 'string' || !id) return
    await downloadManager.cancelDownload(id)
  })

  ipcMain.handle(IPC.DOWNLOAD_DELETE, async (_event, id: string, deleteFile?: boolean) => {
    if (typeof id !== 'string' || !id) return
    await downloadManager.deleteDownload(id, Boolean(deleteFile))
  })

  ipcMain.handle(IPC.DOWNLOAD_RETRY, async (_event, id: string) => {
    if (typeof id !== 'string' || !id) return
    await downloadManager.retryDownload(id)
  })

  ipcMain.handle(IPC.DOWNLOAD_PAUSE_ALL, async () => {
    await downloadManager.pauseAll()
  })

  ipcMain.handle(IPC.DOWNLOAD_RESUME_ALL, async () => {
    await downloadManager.resumeAll()
  })

  ipcMain.handle(IPC.DOWNLOAD_ADD_BATCH, async (_event, req: BatchDownloadRequest) => {
    if (!req || !Array.isArray(req.urls)) return
    const safeUrls = req.urls
      .slice(0, 200)
      .map((u) => sanitizeDownloadUrl(u))
      .filter((u): u is string => Boolean(u))

    if (safeUrls.length === 0) {
      throw new Error('No valid HTTP/HTTPS URLs provided')
    }

    await downloadManager.addBatchDownloads({
      urls: safeUrls,
      savePath: typeof req.savePath === 'string' ? req.savePath.trim() : undefined,
      category: req.category,
    })
  })

  ipcMain.handle(IPC.DOWNLOAD_SCHEDULE, async (_event, req: ScheduleRequest) => {
    if (!req || typeof req.id !== 'string' || !Number.isFinite(req.startTime)) return
    await downloadManager.scheduleDownload(req)
  })

  ipcMain.handle(IPC.DOWNLOAD_RESOLVE_URL, async (_event, url: string) => {
    const safeUrl = sanitizeDownloadUrl(url)
    if (!safeUrl) {
      throw new Error('Invalid URL (only HTTP and HTTPS are supported)')
    }
    return downloadManager.resolveUrl(safeUrl)
  })

  ipcMain.handle(IPC.STORE_GET_DOWNLOADS, async () => {
    return downloadStore.getAll()
  })

  ipcMain.handle(IPC.STORE_GET_SETTINGS, async () => {
    return settingsStore.get()
  })

  ipcMain.handle(IPC.STORE_UPDATE_SETTINGS, async (_event, update: Partial<AppSettings>) => {
    settingsStore.update(update)
    const updated = settingsStore.get()
    downloadManager.onSettingsChanged(updated)
    clipboardMonitor?.setEnabled(updated.clipboardMonitor)
    windowManager.broadcastToAllWindows(IPC.SETTINGS_CHANGED, updated)
  })

  ipcMain.handle(IPC.STORE_GET_STATS, async () => {
    return downloadManager.getStats()
  })

  ipcMain.handle(IPC.DIALOG_SELECT_DIR, async (event) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow
    const result = await dialog.showOpenDialog(senderWindow, {
      properties: ['openDirectory'],
      title: 'Select Download Directory',
    })
    return result.canceled ? null : result.filePaths[0]
  })

  const validateDownloadPath = (rawPath: string): string | null => {
    const settings = settingsStore.get()
    const allowedRoots = [settings.downloadDir, app.getPath('downloads')]
    const knownPaths = new Set<string>()
    for (const item of downloadStore.getAll()) {
      knownPaths.add(path.resolve(item.savePath, item.fileName).toLowerCase())
      if (item.savePath) {
        allowedRoots.push(item.savePath)
      }
    }
    return isSafeLocalFilePath(rawPath, allowedRoots, knownPaths)
  }

  ipcMain.handle(IPC.SHELL_OPEN_FILE, async (_event, filePath: string) => {
    const safePath = validateDownloadPath(filePath)
    if (!safePath) {
      throw new Error('Blocked unsafe or non-existent file path')
    }
    await shell.openPath(safePath)
  })

  ipcMain.handle(IPC.SHELL_OPEN_FOLDER, async (_event, folderPath: string) => {
    const safePath = validateDownloadPath(folderPath)
    if (!safePath) {
      throw new Error('Blocked unsafe or non-existent folder path')
    }
    shell.showItemInFolder(safePath)
  })

  ipcMain.on(IPC.WINDOW_MINIMIZE, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
    if (!win.isDestroyed()) {
      win.minimize()
    }
  })

  ipcMain.on(IPC.WINDOW_MAXIMIZE, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
    if (!win.isDestroyed()) {
      if (win.isMaximized()) {
        win.unmaximize()
      } else {
        win.maximize()
      }
    }
  })

  ipcMain.on(IPC.WINDOW_CLOSE, () => {
    const settings = settingsStore.get()
    if (settings.minimizeToTray) {
      mainWindow.hide()
    } else {
      mainWindow.close()
    }
  })

  ipcMain.on(IPC.WINDOW_CLOSE_CURRENT, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) {
      if (win === mainWindow) {
        const settings = settingsStore.get()
        if (settings.minimizeToTray) mainWindow.hide()
        else mainWindow.close()
      } else if (!win.isDestroyed()) {
        win.close()
      }
    }
  })

  ipcMain.on(IPC.WINDOW_OPEN_PROGRESS, (_event, id: string) => {
    if (typeof id === 'string' && id) {
      windowManager.openProgressWindow(id)
    }
  })

  ipcMain.on(
    IPC.WINDOW_OPEN_COMPLETE,
    (
      _event,
      data: {
        downloadId: string
        fileName: string
        filePath: string
        fileSize: number
      }
    ) => {
      if (data && typeof data.downloadId === 'string') {
        windowManager.openDownloadCompleteWindow({
          downloadId: data.downloadId,
          fileName: sanitizeFileName(data.fileName),
          filePath: String(data.filePath || ''),
          fileSize: Number(data.fileSize) || 0,
        })
      }
    }
  )

  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, () => {
    return mainWindow.isMaximized()
  })
}
