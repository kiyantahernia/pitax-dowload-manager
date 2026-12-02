import * as fs from 'node:fs'
import * as path from 'node:path'

const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/g
const HEADER_INJECTION_RE = /[\r\n\x00]/
const WINDOWS_ILLEGAL_CHARS_RE = /[<>:"/\\|?*]/g
const WINDOWS_RESERVED_NAMES_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i

const ALLOWED_CUSTOM_HEADERS = new Set([
  'cookie',
  'referer',
  'authorization',
  'accept',
  'accept-language',
])

const SENSITIVE_CROSS_ORIGIN_HEADERS = new Set([
  'cookie',
  'authorization',
  'proxy-authorization',
])

/**
 * Validate and normalize a download URL.
 * Allows only HTTP and HTTPS URLs without control characters or excessive length.
 */
export function sanitizeDownloadUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed || trimmed.length > 8192 || HEADER_INJECTION_RE.test(trimmed)) {
    return null
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (!parsed.hostname) return null
    return parsed.toString()
  } catch {
    return null
  }
}

/**
 * Sanitize a file name to prevent path traversal, OS reserved names,
 * illegal Windows characters, and overly long names.
 */
export function sanitizeFileName(rawName: unknown, fallback: string = 'download'): string {
  if (typeof rawName !== 'string' || !rawName.trim()) {
    return fallback
  }

  let candidate = rawName.trim()
  // Decode percent encoding safely once if valid
  try {
    candidate = decodeURIComponent(candidate)
  } catch {
    // Keep original if malformed encoding
  }

  // Strip directory traversal and path separators across Windows and POSIX
  const parts = candidate.split(/[/\\]+/).filter(Boolean)
  candidate = parts.length > 0 ? parts[parts.length - 1] : ''

  // Remove control characters and Windows illegal filename chars
  candidate = candidate
    .replace(CONTROL_CHARS_RE, '')
    .replace(WINDOWS_ILLEGAL_CHARS_RE, '_')
    .replace(/\.+$/g, '')
    .replace(/^\.+/g, '')
    .trim()

  if (!candidate || candidate === '.' || candidate === '..') {
    return fallback
  }

  // Guard against Windows reserved device filenames (CON, NUL, COM1, etc.)
  if (WINDOWS_RESERVED_NAMES_RE.test(candidate)) {
    candidate = `_${candidate}`
  }

  // Enforce safe filename length while preserving extension
  if (candidate.length > 180) {
    const ext = path.extname(candidate)
    const safeExt = ext.length <= 20 ? ext : ''
    const base = path.basename(candidate, ext).slice(0, 180 - safeExt.length)
    candidate = `${base}${safeExt}`
  }

  return candidate || fallback
}

/**
 * Resolve save directory and filename, guaranteeing the target file
 * stays strictly within the resolved base directory (no path traversal or UNC paths).
 */
export function resolveSafeTargetPath(
  requestedDir: unknown,
  rawFileName: unknown,
  defaultDir: string
): { saveDir: string; safeFileName: string; fullPath: string } {
  let baseDir = typeof requestedDir === 'string' ? requestedDir.trim() : ''
  if (
    !baseDir ||
    HEADER_INJECTION_RE.test(baseDir) ||
    baseDir.startsWith('\\\\') ||
    !path.isAbsolute(baseDir)
  ) {
    baseDir = defaultDir
  }

  const resolvedDir = path.resolve(baseDir)
  const safeFileName = sanitizeFileName(rawFileName)
  let resolvedFile = path.resolve(resolvedDir, safeFileName)

  const rel = path.relative(resolvedDir, resolvedFile)
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    resolvedFile = path.resolve(resolvedDir, 'download')
    return {
      saveDir: resolvedDir,
      safeFileName: 'download',
      fullPath: resolvedFile,
    }
  }

  return {
    saveDir: resolvedDir,
    safeFileName,
    fullPath: resolvedFile,
  }
}

/**
 * Find a non-colliding filename in saveDir so new downloads don't silently
 * overwrite existing files on disk (e.g., file.zip -> file (1).zip).
 */
export function getUniqueTargetPath(
  saveDir: string,
  safeFileName: string
): { fileName: string; fullPath: string } {
  const safeResolved = resolveSafeTargetPath(saveDir, safeFileName, saveDir)
  let candidateName = safeResolved.safeFileName
  let candidatePath = safeResolved.fullPath

  if (!fs.existsSync(candidatePath)) {
    return { fileName: candidateName, fullPath: candidatePath }
  }

  const ext = path.extname(candidateName)
  const base = path.basename(candidateName, ext)

  for (let i = 1; i <= 999; i++) {
    const nextName = `${base} (${i})${ext}`
    const nextPath = path.join(safeResolved.saveDir, nextName)
    if (!fs.existsSync(nextPath)) {
      return { fileName: nextName, fullPath: nextPath }
    }
  }

  const timestamped = `${base}-${Date.now()}${ext}`
  return {
    fileName: timestamped,
    fullPath: path.join(safeResolved.saveDir, timestamped),
  }
}

/**
 * Sanitize optional HTTP headers forwarded from browser extensions.
 * Prevents HTTP header injection (CRLF) and restricts to safe download headers.
 */
export function sanitizeRequestHeaders(
  rawHeaders: unknown
): Record<string, string> | undefined {
  if (!rawHeaders || typeof rawHeaders !== 'object' || Array.isArray(rawHeaders)) {
    return undefined
  }

  const clean: Record<string, string> = {}
  let count = 0

  for (const [key, value] of Object.entries(rawHeaders as Record<string, unknown>)) {
    if (count >= 16) break
    if (typeof key !== 'string' || typeof value !== 'string') continue
    if (HEADER_INJECTION_RE.test(key) || HEADER_INJECTION_RE.test(value)) continue

    const lowerKey = key.trim().toLowerCase()
    if (!ALLOWED_CUSTOM_HEADERS.has(lowerKey)) continue
    if (value.length > 16384) continue

    clean[key.trim()] = value.trim()
    count++
  }

  return count > 0 ? clean : undefined
}

/**
 * Strip Cookie / Authorization headers when an HTTP redirect crosses origins.
 * Prevents leaking browser session credentials to third-party CDN domains.
 */
export function filterHeadersForRedirect(
  headers: Record<string, string> | undefined,
  fromUrl: string,
  toUrl: string
): Record<string, string> | undefined {
  if (!headers) return undefined

  try {
    const fromOrigin = new URL(fromUrl).origin
    const toOrigin = new URL(toUrl).origin
    if (fromOrigin === toOrigin) {
      return { ...headers }
    }

    const filtered: Record<string, string> = {}
    for (const [k, v] of Object.entries(headers)) {
      if (!SENSITIVE_CROSS_ORIGIN_HEADERS.has(k.toLowerCase())) {
        filtered[k] = v
      }
    }
    return Object.keys(filtered).length > 0 ? filtered : undefined
  } catch {
    return undefined
  }
}

/**
 * Validate whether a local filesystem path is safe to pass to shell.openPath / showItemInFolder.
 * Blocks remote UNC paths, URI schemes, and verifies path lies under allowed roots or known files.
 */
export function isSafeLocalFilePath(
  targetPath: unknown,
  allowedRoots: string[],
  knownDownloadPaths: Set<string>
): string | null {
  if (typeof targetPath !== 'string' || !targetPath.trim()) return null
  const trimmed = targetPath.trim()

  if (HEADER_INJECTION_RE.test(trimmed)) return null
  // Reject UNC network paths and protocol URIs
  if (trimmed.startsWith('\\\\') || /^[a-zA-Z]{2,}:/.test(trimmed)) {
    // Allow normal Windows drive paths like C:\..., block http:// or ms-msdt:
    if (!/^[a-zA-Z]:[/\\]/.test(trimmed)) return null
  }

  const resolved = path.resolve(trimmed)
  if (!fs.existsSync(resolved)) return null

  if (knownDownloadPaths.has(resolved.toLowerCase())) {
    return resolved
  }

  for (const root of allowedRoots) {
    if (!root) continue
    const resolvedRoot = path.resolve(root)
    const rel = path.relative(resolvedRoot, resolved)
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return resolved
    }
  }

  return null
}

/**
 * Check if an HTTP Origin belongs to a trusted browser extension context.
 */
export function isExtensionOrigin(origin: string | undefined): boolean {
  if (!origin) return false
  return (
    origin.startsWith('chrome-extension://') ||
    origin.startsWith('moz-extension://') ||
    origin.startsWith('extension://')
  )
}
