import * as http from 'node:http'
import { app, BrowserWindow } from 'electron'
import { DownloadManager } from './engine/download-manager'
import { windowManager } from './window-manager'
import {
  isExtensionOrigin,
  sanitizeDownloadUrl,
  sanitizeFileName,
  sanitizeRequestHeaders,
} from './security'

const MAX_BODY_BYTES = 64 * 1024 // 64 KB cap to prevent OOM DoS
const DEDUP_WINDOW_MS = 1500

export class IntegrationServer {
  private server: http.Server | null = null
  private port = 8989
  private mainWindow: BrowserWindow | null = null
  private downloadManager: DownloadManager | null = null
  private recentUrls: Map<string, number> = new Map()

  constructor(port = 8989) {
    this.port = port
  }

  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  setDownloadManager(dm: DownloadManager): void {
    this.downloadManager = dm
  }

  private readJsonBody(req: http.IncomingMessage): Promise<Record<string, any>> {
    return new Promise((resolve, reject) => {
      let size = 0
      const chunks: Buffer[] = []

      req.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > MAX_BODY_BYTES) {
          req.destroy()
          reject(new Error('Payload too large'))
          return
        }
        chunks.push(chunk)
      })

      req.on('end', () => {
        try {
          const text = Buffer.concat(chunks).toString('utf-8')
          const parsed = text ? JSON.parse(text) : {}
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            reject(new Error('Invalid JSON payload'))
            return
          }
          resolve(parsed)
        } catch {
          reject(new Error('Malformed JSON'))
        }
      })

      req.on('error', reject)
    })
  }

  private isDuplicateRequest(url: string): boolean {
    const now = Date.now()
    // Prune expired entries
    for (const [k, ts] of this.recentUrls) {
      if (now - ts > DEDUP_WINDOW_MS) {
        this.recentUrls.delete(k)
      }
    }
    const lastTs = this.recentUrls.get(url)
    if (lastTs && now - lastTs < DEDUP_WINDOW_MS) {
      return true
    }
    this.recentUrls.set(url, now)
    return false
  }

  start(): void {
    if (this.server) return

    this.server = http.createServer(async (req, res) => {
      const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined
      const fetchSite = typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : undefined

      // Reject cross-site requests from web pages (CSRF / local SSRF protection)
      if (origin && !isExtensionOrigin(origin)) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: 'Forbidden origin' }))
        return
      }
      if (fetchSite === 'cross-site' && !isExtensionOrigin(origin)) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: 'Forbidden cross-site request' }))
        return
      }

      // Reflect CORS only for trusted browser extensions (never wildcard *)
      if (origin && isExtensionOrigin(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Vary', 'Origin')
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cache-Control', 'no-store')

      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
      }

      let pathname = '/'
      try {
        pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: 'Invalid request URL' }))
        return
      }

      // Health check endpoint
      if (req.method === 'GET' && (pathname === '/ping' || pathname === '/status' || pathname === '/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true, app: 'PitaXDM', version: app.getVersion() }))
        return
      }

      // Enforce application/json for state-changing POST requests
      if (req.method === 'POST') {
        const contentType = String(req.headers['content-type'] || '').toLowerCase()
        if (!contentType.includes('application/json')) {
          res.writeHead(415, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: 'Content-Type must be application/json' }))
          return
        }
      }

      // Add download endpoint
      if (req.method === 'POST' && pathname === '/add-download') {
        try {
          const data = await this.readJsonBody(req)
          const safeUrl = sanitizeDownloadUrl(data.url)
          if (!safeUrl) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: false, error: 'Valid HTTP/HTTPS URL is required' }))
            return
          }

          if (this.isDuplicateRequest(safeUrl)) {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: true, deduplicated: true }))
            return
          }

          const safeFileName = typeof data.fileName === 'string' && data.fileName.trim()
            ? sanitizeFileName(data.fileName, '')
            : undefined
          const safeSize = typeof data.fileSize === 'number' && Number.isFinite(data.fileSize) && data.fileSize > 0
            ? Math.floor(data.fileSize)
            : 0
          const safeHeaders = sanitizeRequestHeaders(data.headers)

          // Open the compact horizontal rectangle window (NOT the main window!)
          windowManager.openDownloadInfoWindow({
            url: safeUrl,
            fileName: safeFileName,
            fileSize: safeSize,
            mime: typeof data.mime === 'string' ? data.mime.slice(0, 128) : undefined,
            referrer: typeof data.referrer === 'string' ? sanitizeDownloadUrl(data.referrer) || undefined : undefined,
            headers: safeHeaders,
          })

          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, message: 'URL received by PitaXDM' }))
        } catch (err: any) {
          const status = err?.message === 'Payload too large' ? 413 : 400
          res.writeHead(status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: err?.message || 'Invalid request' }))
        }
        return
      }

      // Resolve URL endpoint
      if (req.method === 'POST' && pathname === '/resolve-url') {
        try {
          const data = await this.readJsonBody(req)
          const safeUrl = sanitizeDownloadUrl(data.url)
          if (!safeUrl || !this.downloadManager) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: false, error: 'Invalid request' }))
            return
          }

          const info = await this.downloadManager.resolveUrl(safeUrl)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, info }))
        } catch (err: any) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to resolve URL' }))
        }
        return
      }

      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: 'Not found' }))
    })

    this.server.on('error', (err) => {
      console.warn('Integration server port conflict or error:', err.message)
    })

    this.server.listen(this.port, '127.0.0.1', () => {
      console.log(`PitaXDM integration server listening on http://127.0.0.1:${this.port}`)
    })
  }

  stop(): void {
    if (this.server) {
      this.server.close()
      this.server = null
    }
  }
}
