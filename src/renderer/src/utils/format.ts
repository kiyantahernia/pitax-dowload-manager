import { CATEGORY_EXTENSIONS } from '@shared/constants'
import type { FileCategory } from '@shared/types'

/**
 * Format bytes into human-readable string.
 * @example formatBytes(1536) → "1.5 KB"
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  if (bytes < 0) return '—'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const k = 1024
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  const value = bytes / Math.pow(k, i)

  return `${value < 10 ? value.toFixed(2) : value < 100 ? value.toFixed(1) : value.toFixed(0)} ${units[i]}`
}

/**
 * Format download speed.
 * @example formatSpeed(1572864) → "1.50 MB/s"
 */
export function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec <= 0) return '—'
  return `${formatBytes(bytesPerSec)}/s`
}

/**
 * Format seconds into human-readable time remaining.
 * @example formatTime(150) → "2m 30s"
 */
export function formatTime(seconds: number): string {
  if (seconds <= 0 || !isFinite(seconds)) return '—'

  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)

  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

/**
 * Format progress ratio to percentage string.
 * @example formatProgress(0.654) → "65.4%"
 */
export function formatProgress(ratio: number): string {
  if (ratio < 0) return '0%'
  if (ratio >= 1) return '100%'
  return `${(ratio * 100).toFixed(1)}%`
}

/**
 * Get file extension from filename.
 * @example getFileExtension("video.mp4") → "mp4"
 */
export function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  if (parts.length < 2) return ''
  return (parts.pop() || '').toLowerCase()
}

/**
 * Determine file category from extension.
 * @example getCategoryFromExtension("mp4") → "video"
 */
export function getCategoryFromExtension(ext: string): FileCategory {
  const lowerExt = ext.toLowerCase()
  for (const [category, extensions] of Object.entries(CATEGORY_EXTENSIONS)) {
    if (extensions.includes(lowerExt)) {
      return category as FileCategory
    }
  }
  return 'general'
}

/**
 * Truncate filename preserving extension.
 * @example truncateFilename("very-long-filename.mp4", 20) → "very-long-fi...e.mp4"
 */
export function truncateFilename(name: string, maxLen: number = 35): string {
  if (name.length <= maxLen) return name

  const ext = getFileExtension(name)
  const base = ext ? name.slice(0, -(ext.length + 1)) : name
  const suffix = ext ? `.${ext}` : ''

  const available = maxLen - suffix.length - 3 // 3 for "..."
  if (available <= 0) return name.slice(0, maxLen - 3) + '...'

  const frontLen = Math.ceil(available * 0.6)
  const backLen = available - frontLen

  return `${base.slice(0, frontLen)}...${backLen > 0 ? base.slice(-backLen) : ''}${suffix}`
}
