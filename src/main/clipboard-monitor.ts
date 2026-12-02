import { clipboard, BrowserWindow } from 'electron'
import { IPC, URL_PATTERN, DOWNLOADABLE_EXTENSIONS } from '@shared/constants'
import { sanitizeDownloadUrl } from './security'

/**
 * Monitors clipboard for downloadable URLs and notifies the renderer when enabled.
 */
export class ClipboardMonitor {
  private timer: ReturnType<typeof setInterval> | null = null
  private lastDetectedUrl: string = ''
  private enabled: boolean
  private mainWindow: BrowserWindow | null = null

  constructor(enabled: boolean = false) {
    this.enabled = enabled
  }

  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  async start(): Promise<void> {
    if (this.timer) return
    try {
      const initial = await clipboard.readText()
      this.lastDetectedUrl = (initial || '').trim()
    } catch {
      this.lastDetectedUrl = ''
    }

    this.timer = setInterval(() => {
      if (!this.enabled) return
      void this.check()
    }, 1500)
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  private async check(): Promise<void> {
    try {
      const text = ((await clipboard.readText()) || '').trim()
      if (!text || text === this.lastDetectedUrl) return

      const urls = text.match(URL_PATTERN)
      if (!urls || urls.length === 0) return

      const safeUrl = sanitizeDownloadUrl(urls[0])
      if (!safeUrl) return

      if (this.isDownloadableUrl(safeUrl)) {
        this.lastDetectedUrl = text
        this.notifyRenderer(safeUrl)
      }
    } catch {
      // Clipboard access can fail transiently, ignore
    }
  }

  private isDownloadableUrl(url: string): boolean {
    try {
      const parsed = new URL(url)
      const pathParts = parsed.pathname.split('/')
      const lastPart = pathParts[pathParts.length - 1] || ''
      const dotIdx = lastPart.lastIndexOf('.')

      if (dotIdx > 0) {
        const ext = lastPart.substring(dotIdx + 1).toLowerCase()
        return DOWNLOADABLE_EXTENSIONS.includes(ext)
      }

      const searchLower = parsed.search.toLowerCase()
      if (
        searchLower.includes('download') ||
        searchLower.includes('file') ||
        searchLower.includes('attachment')
      ) {
        return true
      }
    } catch {
      // Invalid URL
    }
    return false
  }

  private notifyRenderer(url: string): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(IPC.CLIPBOARD_URL_DETECTED, url)
    }
  }
}
