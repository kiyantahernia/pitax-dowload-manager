import * as fs from 'node:fs'
import * as path from 'node:path'
import { app } from 'electron'
import type { DownloadItem, AppSettings } from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { sanitizeFileName } from './security'

function stripProtoPollution<T>(obj: unknown): Partial<T> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {}
  }
  const clean: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue
    clean[k] = v
  }
  return clean as Partial<T>
}

class JsonStore<T extends Record<string, any>> {
  private filePath: string
  private data: T

  constructor(name: string, defaults: T) {
    const userDataPath = app.getPath('userData')
    this.filePath = path.join(userDataPath, `${name}.json`)
    this.data = this.load(defaults)
  }

  private load(defaults: T): T {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8')
        const parsed = stripProtoPollution<T>(JSON.parse(raw))
        return { ...defaults, ...parsed }
      }
    } catch (err) {
      console.error(`Failed to load ${this.filePath}:`, err)
    }
    return { ...defaults }
  }

  save(): void {
    try {
      const dir = path.dirname(this.filePath)
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }
      const tmpPath = `${this.filePath}.${process.pid}.tmp`
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8')
      fs.renameSync(tmpPath, this.filePath)
    } catch (err) {
      console.error(`Failed to save ${this.filePath}:`, err)
    }
  }

  get(): T {
    return { ...this.data }
  }

  set(update: Partial<T>): void {
    this.data = { ...this.data, ...stripProtoPollution<T>(update) }
    this.save()
  }

  reset(defaults: T): void {
    this.data = { ...defaults }
    this.save()
  }

  getRaw(): T {
    return this.data
  }
}

export class DownloadStore {
  private store: JsonStore<{ downloads: DownloadItem[] }>

  constructor() {
    this.store = new JsonStore('downloads', { downloads: [] })
    // Validate array integrity on startup
    const raw = this.store.getRaw()
    if (!Array.isArray(raw.downloads)) {
      this.store.set({ downloads: [] })
    } else {
      raw.downloads = raw.downloads.map((d) => ({
        ...d,
        fileName: sanitizeFileName(d.fileName),
      }))
    }
  }

  getAll(): DownloadItem[] {
    return this.store.get().downloads
  }

  getById(id: string): DownloadItem | undefined {
    return this.store.getRaw().downloads.find((d) => d.id === id)
  }

  add(item: DownloadItem): void {
    const data = this.store.getRaw()
    data.downloads.unshift(item)
    this.store.save()
  }

  update(id: string, update: Partial<DownloadItem>): void {
    const data = this.store.getRaw()
    const idx = data.downloads.findIndex((d) => d.id === id)
    if (idx !== -1) {
      data.downloads[idx] = { ...data.downloads[idx], ...update }
      this.store.save()
    }
  }

  remove(id: string): void {
    const data = this.store.getRaw()
    data.downloads = data.downloads.filter((d) => d.id !== id)
    this.store.save()
  }

  clear(): void {
    this.store.set({ downloads: [] })
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, Math.round(num)))
}

export class SettingsStore {
  private store: JsonStore<AppSettings>
  private defaults: AppSettings

  constructor() {
    this.defaults = {
      ...DEFAULT_SETTINGS,
      downloadDir: app.getPath('downloads'),
      tempDir: path.join(app.getPath('temp'), 'pitaxdm'),
    }
    this.store = new JsonStore('settings', this.defaults)
    this.sanitizeAndMigrate()
  }

  private sanitizeAndMigrate(): void {
    const cur = this.store.get()
    const clean = this.validateUpdate(cur)

    // Migrate legacy userAgent that triggers CDN 403 blocks
    if (!cur.userAgent || cur.userAgent === 'PitaXDM/1.0') {
      clean.userAgent = this.defaults.userAgent
    }

    this.store.set(clean)
  }

  private validateUpdate(input: Partial<AppSettings>): Partial<AppSettings> {
    const out: Partial<AppSettings> = {}
    const safe = stripProtoPollution<AppSettings>(input)

    if (typeof safe.downloadDir === 'string' && safe.downloadDir.trim() && !safe.downloadDir.startsWith('\\\\') && path.isAbsolute(safe.downloadDir.trim())) {
      out.downloadDir = path.resolve(safe.downloadDir.trim())
    }
    if (typeof safe.tempDir === 'string' && safe.tempDir.trim() && !safe.tempDir.startsWith('\\\\') && path.isAbsolute(safe.tempDir.trim())) {
      out.tempDir = path.resolve(safe.tempDir.trim())
    }
    if (safe.maxParallelDownloads !== undefined) {
      out.maxParallelDownloads = clampInt(safe.maxParallelDownloads, 1, 10, this.defaults.maxParallelDownloads)
    }
    if (safe.defaultSegments !== undefined) {
      out.defaultSegments = clampInt(safe.defaultSegments, 1, 32, this.defaults.defaultSegments)
    }
    if (safe.maxSegments !== undefined) {
      out.maxSegments = clampInt(safe.maxSegments, 1, 32, this.defaults.maxSegments)
    }
    if (safe.speedLimit !== undefined) {
      out.speedLimit = clampInt(safe.speedLimit, 0, 1024 * 1024 * 1024, this.defaults.speedLimit)
    }
    if (typeof safe.autoStartDownload === 'boolean') out.autoStartDownload = safe.autoStartDownload
    if (typeof safe.clipboardMonitor === 'boolean') out.clipboardMonitor = safe.clipboardMonitor
    if (typeof safe.minimizeToTray === 'boolean') out.minimizeToTray = safe.minimizeToTray
    if (typeof safe.startMinimized === 'boolean') out.startMinimized = safe.startMinimized
    if (typeof safe.showNotifications === 'boolean') out.showNotifications = safe.showNotifications
    if (typeof safe.soundOnComplete === 'boolean') out.soundOnComplete = safe.soundOnComplete
    if (safe.language === 'en' || safe.language === 'fa') out.language = safe.language
    if (safe.theme === 'dark' || safe.theme === 'light' || safe.theme === 'system') out.theme = safe.theme
    if (typeof safe.autoRetry === 'boolean') out.autoRetry = safe.autoRetry
    if (safe.maxRetries !== undefined) {
      out.maxRetries = clampInt(safe.maxRetries, 0, 20, this.defaults.maxRetries)
    }
    if (safe.retryDelay !== undefined) {
      out.retryDelay = clampInt(safe.retryDelay, 1, 60, this.defaults.retryDelay)
    }
    if (typeof safe.userAgent === 'string' && safe.userAgent.trim() && !/[\r\n\0]/.test(safe.userAgent)) {
      out.userAgent = safe.userAgent.trim().slice(0, 512)
    }

    return out
  }

  get(): AppSettings {
    return this.store.get()
  }

  update(update: Partial<AppSettings>): void {
    const validated = this.validateUpdate(update)
    if (Object.keys(validated).length > 0) {
      this.store.set(validated)
    }
  }

  reset(): void {
    this.store.reset(this.defaults)
  }
}
