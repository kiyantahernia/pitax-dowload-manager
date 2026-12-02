import { BrowserWindow } from 'electron'
import * as crypto from 'node:crypto'
import * as path from 'node:path'
import { IPC } from '@shared/constants'
import type {
  AddDownloadRequest,
  BatchDownloadRequest,
  ScheduleRequest,
  DownloadItem,
  DownloadProgressUpdate,
  ResolvedFileInfo,
  AppStats,
  AppSettings,
} from '@shared/types'
import { DownloadTask } from './download-task'
import { SpeedLimiter } from './speed-limiter'
import { QueueManager } from './queue-manager'
import { Scheduler } from './scheduler'
import { DownloadStore, SettingsStore } from '../store'
import { windowManager } from '../window-manager'
import { resolveSafeTargetPath, sanitizeDownloadUrl, sanitizeRequestHeaders } from '../security'

export class DownloadManager {
  private tasks: Map<string, DownloadTask> = new Map()
  private speedLimiter: SpeedLimiter
  private queueManager: QueueManager
  private scheduler: Scheduler
  private mainWindow: BrowserWindow | null = null
  private downloadStore: DownloadStore
  private settingsStore: SettingsStore

  constructor(downloadStore: DownloadStore, settingsStore: SettingsStore) {
    this.downloadStore = downloadStore
    this.settingsStore = settingsStore

    const settings = settingsStore.get()
    this.speedLimiter = new SpeedLimiter(settings.speedLimit)
    this.queueManager = new QueueManager(settings.maxParallelDownloads)

    this.scheduler = new Scheduler((id, action) => {
      if (action === 'start') {
        this.resumeDownload(id)
      } else {
        this.pauseDownload(id)
      }
    })

    this.restorePersistedDownloads(settings)
  }

  private restorePersistedDownloads(settings: AppSettings): void {
    for (const saved of this.downloadStore.getAll()) {
      const normalizedItem = { ...saved }
      if (
        normalizedItem.status === 'downloading' ||
        normalizedItem.status === 'resolving' ||
        normalizedItem.status === 'merging'
      ) {
        normalizedItem.status = 'paused'
        normalizedItem.speed = 0
        this.downloadStore.update(normalizedItem.id, { status: 'paused', speed: 0 })
      }

      const task = new DownloadTask({
        id: normalizedItem.id,
        url: normalizedItem.url,
        fileName: normalizedItem.fileName,
        savePath: normalizedItem.savePath,
        tempPath: normalizedItem.tempPath || path.join(settings.tempDir, normalizedItem.id),
        category: normalizedItem.category,
        segments: normalizedItem.segmentCount,
        headers: normalizedItem.headers,
        settings,
        speedLimiter: this.speedLimiter,
        existingItem: normalizedItem,
      })
      this.setupTaskListeners(task)
      this.tasks.set(normalizedItem.id, task)
    }
  }

  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  async addDownload(req: AddDownloadRequest): Promise<DownloadItem> {
    const safeUrl = sanitizeDownloadUrl(req.url)
    if (!safeUrl) {
      throw new Error('Invalid download URL')
    }

    const settings = this.settingsStore.get()
    const id = crypto.randomUUID()
    const safeTarget = resolveSafeTargetPath(
      req.savePath,
      req.fileName || 'download',
      settings.downloadDir
    )

    const task = new DownloadTask({
      id,
      url: safeUrl,
      fileName: req.fileName ? safeTarget.safeFileName : undefined,
      savePath: safeTarget.saveDir,
      tempPath: path.join(settings.tempDir, id),
      category: req.category,
      segments: req.segments || settings.defaultSegments,
      headers: sanitizeRequestHeaders(req.headers),
      settings,
      speedLimiter: this.speedLimiter,
    })

    this.setupTaskListeners(task)
    this.tasks.set(id, task)

    const item = task.getItem()
    this.downloadStore.add(item)
    this.send(IPC.DOWNLOAD_ADDED, item)

    if (req.startImmediately !== false && settings.autoStartDownload) {
      if (this.queueManager.hasCapacity()) {
        this.queueManager.markActive()
        task.start()
      } else {
        this.queueManager.enqueue(id)
        this.downloadStore.update(id, { status: 'queued' })
      }
    }

    return task.getItem()
  }

  async pauseDownload(id: string): Promise<void> {
    const task = this.tasks.get(id)
    if (task && task.status === 'downloading') {
      task.pause()
      this.downloadStore.update(id, task.getItem())
      this.queueManager.markInactive()
      this.processQueue()
    }
  }

  async resumeDownload(id: string): Promise<void> {
    const task = this.tasks.get(id)
    if (!task) return

    if (task.status === 'paused' || task.status === 'pending' || task.status === 'queued') {
      if (this.queueManager.hasCapacity()) {
        this.queueManager.markActive()
        if (task.status === 'paused') {
          task.resume()
        } else {
          task.start()
        }
      } else {
        this.queueManager.enqueue(id)
        this.downloadStore.update(id, { status: 'queued' })
      }
    }
  }

  async cancelDownload(id: string): Promise<void> {
    const task = this.tasks.get(id)
    if (task) {
      const wasActive = task.status === 'downloading'
      task.cancel()
      this.downloadStore.update(id, task.getItem())
      if (wasActive) {
        this.queueManager.markInactive()
        this.processQueue()
      }
    }
    this.queueManager.dequeue(id)
  }

  async deleteDownload(id: string, deleteFile: boolean = false): Promise<void> {
    const task = this.tasks.get(id)
    if (task) {
      const wasActive = task.status === 'downloading'
      task.cancel()
      if (deleteFile) {
        task.deleteFile()
      }
      this.tasks.delete(id)
      if (wasActive) {
        this.queueManager.markInactive()
      }
    }
    this.queueManager.dequeue(id)
    this.downloadStore.remove(id)
    this.send(IPC.DOWNLOAD_REMOVED, { id })
    this.processQueue()
  }

  async retryDownload(id: string): Promise<void> {
    const task = this.tasks.get(id)
    if (task && (task.status === 'failed' || task.status === 'cancelled')) {
      if (this.queueManager.hasCapacity()) {
        this.queueManager.markActive()
        task.retry()
      } else {
        this.queueManager.enqueue(id)
        this.downloadStore.update(id, { status: 'queued' })
      }
    }
  }

  async pauseAll(): Promise<void> {
    for (const task of this.tasks.values()) {
      if (task.status === 'downloading') {
        task.pause()
        this.downloadStore.update(task.id, task.getItem())
        this.queueManager.markInactive()
      }
    }
  }

  async resumeAll(): Promise<void> {
    for (const task of this.tasks.values()) {
      if (task.status === 'paused') {
        if (this.queueManager.hasCapacity()) {
          this.queueManager.markActive()
          task.resume()
        } else {
          this.queueManager.enqueue(task.id)
        }
      }
    }
  }

  async addBatchDownloads(req: BatchDownloadRequest): Promise<void> {
    for (const url of req.urls) {
      const safeUrl = sanitizeDownloadUrl(url)
      if (!safeUrl) continue
      await this.addDownload({
        url: safeUrl,
        savePath: req.savePath,
        category: req.category,
        startImmediately: true,
      })
    }
  }

  async scheduleDownload(req: ScheduleRequest): Promise<void> {
    this.scheduler.schedule(req.id, req.startTime, req.endTime)
    this.downloadStore.update(req.id, {
      status: 'scheduled',
      scheduledAt: req.startTime,
    })
  }

  async resolveUrl(url: string): Promise<ResolvedFileInfo> {
    const safeUrl = sanitizeDownloadUrl(url)
    if (!safeUrl) {
      throw new Error('Invalid download URL')
    }
    const settings = this.settingsStore.get()
    return DownloadTask.resolveUrl(safeUrl, settings.userAgent)
  }

  getDownloads(): DownloadItem[] {
    return this.downloadStore.getAll()
  }

  getStats(): AppStats {
    const downloads = this.downloadStore.getAll()
    let currentSpeed = 0

    for (const task of this.tasks.values()) {
      if (task.status === 'downloading') {
        currentSpeed += task.getItem().speed
      }
    }

    return {
      totalDownloads: downloads.length,
      completedDownloads: downloads.filter((d) => d.status === 'completed').length,
      totalBytesDownloaded: downloads.reduce((sum, d) => sum + d.downloadedBytes, 0),
      activeDownloads: this.queueManager.getActiveCount(),
      queuedDownloads: this.queueManager.size(),
      currentSpeed,
    }
  }

  onSettingsChanged(settings: AppSettings): void {
    this.speedLimiter.setLimit(settings.speedLimit)
    this.queueManager.setMaxParallel(settings.maxParallelDownloads)
    this.processQueue()
  }

  destroy(): void {
    this.scheduler.destroy()
    this.speedLimiter.destroy()
    for (const task of this.tasks.values()) {
      if (task.status === 'downloading') {
        task.pause()
        this.downloadStore.update(task.id, task.getItem())
      }
    }
  }

  private setupTaskListeners(task: DownloadTask): void {
    task.on('progress', (update: DownloadProgressUpdate) => {
      windowManager.broadcastToAllWindows(IPC.DOWNLOAD_PROGRESS, update)
    })

    task.on('completed', (item: DownloadItem) => {
      this.downloadStore.update(item.id, item)
      this.queueManager.markInactive()
      windowManager.broadcastToAllWindows(IPC.DOWNLOAD_COMPLETED, item)

      // Close standalone progress dialog for this download
      windowManager.closeProgressWindow(item.id)

      // Respect "Don't show this dialog again" preference
      if (this.settingsStore.get().showNotifications !== false) {
        const fullPath = path.join(item.savePath, item.fileName)
        windowManager.openDownloadCompleteWindow({
          downloadId: item.id,
          fileName: item.fileName,
          filePath: fullPath,
          fileSize: item.fileSize,
        })
      }

      this.processQueue()
    })

    task.on('failed', (item: DownloadItem) => {
      this.downloadStore.update(item.id, item)
      this.queueManager.markInactive()
      windowManager.broadcastToAllWindows(IPC.DOWNLOAD_FAILED, item)
      this.processQueue()
    })

    task.on('status-changed', (data: { id: string; status: string }) => {
      this.downloadStore.update(data.id, { status: data.status as any })
      windowManager.broadcastToAllWindows(IPC.DOWNLOAD_STATUS_CHANGED, data)
    })
  }

  private processQueue(): void {
    while (this.queueManager.hasCapacity()) {
      const nextId = this.queueManager.getNext()
      if (!nextId) break

      const task = this.tasks.get(nextId)
      if (task) {
        this.queueManager.markActive()
        if (task.status === 'queued' || task.status === 'pending') {
          task.start()
        } else if (task.status === 'paused') {
          task.resume()
        }
      }
    }
  }

  private send(channel: string, data: any): void {
    windowManager.broadcastToAllWindows(channel, data)
  }
}
