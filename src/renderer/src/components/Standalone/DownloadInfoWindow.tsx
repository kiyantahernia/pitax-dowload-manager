import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { formatBytes } from '@renderer/utils/format'
import { CATEGORY_EXTENSIONS } from '@shared/constants'
import type { FileCategory } from '@shared/types'
import { X, Play, Clock, FolderOpen } from 'lucide-react'
import FileTypeIcon, { getFileCategoryInfo } from '@renderer/components/common/FileTypeIcon'
import BrandLogo from '@renderer/components/common/BrandLogo'

export default function DownloadInfoWindow() {
  const { t } = useTranslation()
  const searchParams = new URLSearchParams(window.location.search)
  const reqId = searchParams.get('reqId') || ''
  const initialUrl = searchParams.get('url') || ''
  const initialName = searchParams.get('fileName') || ''
  const initialSizeParam = parseInt(searchParams.get('fileSize') || '0', 10)

  const headersRef = useRef<Record<string, string> | undefined>(undefined)

  const [url, setUrl] = useState(initialUrl)
  const [fileName, setFileName] = useState(initialName)
  const [savePath, setSavePath] = useState('')
  const [category, setCategory] = useState<FileCategory>('general')
  const [resolving, setResolving] = useState(false)
  const [fileInfo, setFileInfo] = useState<{ size: number; name: string } | null>(
    initialSizeParam > 0 ? { size: initialSizeParam, name: initialName } : null
  )
  const [error, setError] = useState('')

  const detectCat = (name: string): FileCategory => {
    const ext = name.split('.').pop()?.toLowerCase() || ''
    for (const [cat, exts] of Object.entries(CATEGORY_EXTENSIONS)) {
      if (exts.includes(ext)) return cat as FileCategory
    }
    return 'general'
  }

  useEffect(() => {
    // Retrieve sensitive headers/payload securely from main process memory (not URL query string)
    if (reqId) {
      window.api
        .getDownloadInfoData(reqId)
        .then((payload) => {
          if (payload?.headers) {
            headersRef.current = payload.headers
          }
        })
        .catch(() => {})
    }

    let effectiveName = initialName
    if (!effectiveName && initialUrl) {
      try {
        const p = new URL(initialUrl).pathname.split('/').filter(Boolean).pop()
        if (p) effectiveName = decodeURIComponent(p)
      } catch {
        // ignore
      }
    }
    if (effectiveName) {
      setFileName(effectiveName)
      setCategory(detectCat(effectiveName))
    }

    window.api.getSettings().then((s) => {
      setSavePath(s.downloadDir)
    })

    if (initialUrl && initialSizeParam <= 0) {
      resolveUrl(initialUrl)
    }
  }, [reqId, initialUrl, initialName, initialSizeParam])

  const resolveUrl = async (urlToResolve: string) => {
    if (!urlToResolve.trim()) return
    setResolving(true)
    setError('')
    try {
      const info = await window.api.resolveUrl(urlToResolve.trim())
      setFileInfo({ size: info.fileSize, name: info.fileName })
      if (info.fileName && (!fileName || fileName === 'download')) {
        setFileName(info.fileName)
        setCategory(detectCat(info.fileName))
      }
    } catch (err: any) {
      const fallback = urlToResolve.split('/').pop()?.split('?')[0] || 'file'
      if (!fileName) {
        setFileName(fallback)
        setCategory(detectCat(fallback))
      }
      setError(err.message || 'Error resolving file')
    } finally {
      setResolving(false)
    }
  }

  const handleStart = async () => {
    if (!url.trim()) return
    try {
      const item = await window.api.addDownload({
        url: url.trim(),
        fileName: fileName || undefined,
        savePath: savePath || undefined,
        category,
        headers: headersRef.current,
        startImmediately: true,
      })
      window.api.openProgressWindow(item.id)
      window.api.closeCurrentWindow()
    } catch (err: any) {
      setError(err.message || 'Failed to start download')
    }
  }

  const handleQueue = async () => {
    if (!url.trim()) return
    try {
      await window.api.addDownload({
        url: url.trim(),
        fileName: fileName || undefined,
        savePath: savePath || undefined,
        category,
        headers: headersRef.current,
        startImmediately: false,
      })
      window.api.closeCurrentWindow()
    } catch (err: any) {
      setError(err.message || 'Failed to queue download')
    }
  }

  const handleBrowse = async () => {
    const dir = await window.api.selectDirectory()
    if (dir) setSavePath(dir)
  }

  const displayName = fileName || (url ? url.split('/').pop()?.split('?')[0] || 'file' : 'file')
  const catInfo = getFileCategoryInfo(displayName)
  const currentSize = fileInfo?.size || initialSizeParam

  return (
    <div className="h-screen w-screen flex flex-col bg-white dark:bg-surface-900 text-zinc-900 dark:text-white select-none border border-zinc-300 dark:border-surface-600 overflow-hidden font-sans">
      {/* Title Bar */}
      <div className="titlebar-drag h-7 flex items-center justify-between px-3 bg-zinc-100 dark:bg-surface-950 border-b border-zinc-200 dark:border-surface-700">
        <span className="text-xs font-semibold text-zinc-900 dark:text-white tracking-wide flex items-center gap-1.5">
          <BrandLogo size={14} className="text-zinc-900 dark:text-white" />
          {t('dialogs.addDownload', 'Download File Info')}
        </span>
        <button
          onClick={() => window.api.closeCurrentWindow()}
          className="titlebar-no-drag text-zinc-500 hover:text-black dark:hover:text-white p-1 rounded hover:bg-zinc-200 dark:hover:bg-surface-700 transition-colors cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 px-3.5 py-2.5 flex flex-col justify-between overflow-hidden">
        <div className="flex items-stretch gap-3">
          {/* Left Side: System File Icon & Prominent Size Panel */}
          <div className="w-28 flex-shrink-0 bg-zinc-50 dark:bg-surface-800/80 border border-zinc-200 dark:border-surface-700 rounded-lg p-2 flex flex-col items-center justify-center text-center shadow-xs">
            <FileTypeIcon fileName={displayName} size={42} />

            <div className="mt-1.5 w-full">
              <span className="block text-xs font-bold text-zinc-900 dark:text-white font-mono truncate">
                {resolving ? 'Checking...' : currentSize > 0 ? formatBytes(currentSize) : 'Unknown size'}
              </span>
              <span className="block text-xxs text-zinc-500 dark:text-zinc-400 font-medium truncate uppercase tracking-tight">
                {catInfo.label}
              </span>
            </div>
          </div>

          {/* Right Side: URL, Category, and Save Path */}
          <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5 space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-14 text-zinc-500 dark:text-zinc-400 font-medium flex-shrink-0">URL:</span>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') resolveUrl(url)
                }}
                placeholder="https://..."
                className="flex-1 h-6.5 px-2 text-xs rounded bg-zinc-50 dark:bg-surface-800 border border-zinc-300 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 font-mono outline-none focus:border-black dark:focus:border-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-14 text-zinc-500 dark:text-zinc-400 font-medium flex-shrink-0">Category:</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FileCategory)}
                className="h-6.5 px-2 text-xs rounded bg-white dark:bg-surface-800 border border-zinc-300 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none cursor-pointer flex-1"
              >
                <option value="general">General</option>
                <option value="compressed">Compressed (Archives)</option>
                <option value="video">Video</option>
                <option value="music">Music</option>
                <option value="document">Documents</option>
                <option value="program">Programs</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-14 text-zinc-500 dark:text-zinc-400 font-medium flex-shrink-0">Save to:</span>
              <div className="flex-1 flex gap-1 min-w-0">
                <input
                  type="text"
                  value={savePath ? `${savePath}\\${displayName}` : displayName}
                  onChange={(e) => {
                    const val = e.target.value
                    const parts = val.split('\\')
                    setFileName(parts.pop() || '')
                    setSavePath(parts.join('\\'))
                  }}
                  className="flex-1 h-6.5 px-2 text-xs rounded bg-zinc-50 dark:bg-surface-800 border border-zinc-300 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none focus:border-black dark:focus:border-white truncate font-mono"
                />
                <button
                  type="button"
                  onClick={handleBrowse}
                  className="px-2 h-6.5 rounded border border-zinc-300 dark:border-surface-600 bg-zinc-100 dark:bg-surface-800 hover:bg-zinc-200 dark:hover:bg-surface-700 text-zinc-800 dark:text-zinc-200 font-bold cursor-pointer transition-colors"
                  title="Browse"
                >
                  <FolderOpen size={12} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <p className="text-xxs text-red-500 dark:text-red-400 truncate px-1">{error}</p>
        )}

        {/* Bottom Actions Row */}
        <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-surface-700">
          <button
            type="button"
            onClick={() => window.api.closeCurrentWindow()}
            className="h-7 px-3.5 rounded text-xs text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-surface-800 hover:text-black dark:hover:text-white cursor-pointer transition-colors"
          >
            {t('common.cancel', 'Cancel')}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleQueue}
              disabled={!url.trim()}
              className="h-7 px-3 rounded text-xs font-medium border border-zinc-300 dark:border-surface-600 bg-zinc-100 hover:bg-zinc-200 text-zinc-900 dark:bg-surface-800 dark:text-zinc-200 dark:hover:bg-surface-700 cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <Clock size={12} />
              <span>{t('progress.downloadLater', 'Download Later')}</span>
            </button>

            <button
              type="button"
              onClick={handleStart}
              disabled={!url.trim()}
              className="h-7 px-4 rounded text-xs font-bold bg-black text-white hover:bg-zinc-800 border border-black dark:bg-white dark:text-black dark:hover:bg-zinc-200 dark:border-white shadow-xs cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <Play size={11} fill="currentColor" />
              <span>{t('progress.startDownload', 'Start Download')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
