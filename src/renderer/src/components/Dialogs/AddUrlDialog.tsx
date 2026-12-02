import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import Dialog from '@renderer/components/common/Dialog'
import Button from '@renderer/components/common/Button'
import { formatBytes } from '@renderer/utils/format'
import { CATEGORY_EXTENSIONS } from '@shared/constants'
import type { FileCategory } from '@shared/types'
import { Play, Clock, ArrowRight, FolderOpen } from 'lucide-react'
import FileTypeIcon, { getFileCategoryInfo } from '@renderer/components/common/FileTypeIcon'

export default function AddUrlDialog() {
  const { t } = useTranslation()
  const show = useUIStore((s) => s.showAddDialog)
  const clipboardUrl = useUIStore((s) => s.clipboardUrl)
  const setShowAddDialog = useUIStore((s) => s.setShowAddDialog)
  const setShowProgressDialog = useUIStore((s) => s.setShowProgressDialog)
  const settings = useSettingsStore((s) => s.settings)

  const [step, setStep] = useState<'enter_url' | 'file_info'>('enter_url')
  const [url, setUrl] = useState('')
  const [fileName, setFileName] = useState('')
  const [savePath, setSavePath] = useState('')
  const [category, setCategory] = useState<FileCategory>('general')
  const [resolving, setResolving] = useState(false)
  const [fileInfo, setFileInfo] = useState<{ size: number; name: string } | null>(null)
  const [error, setError] = useState('')

  const urlInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (show) {
      setSavePath(settings.downloadDir)
      setFileInfo(null)
      setError('')

      if (clipboardUrl) {
        setUrl(clipboardUrl)
        setStep('file_info')
        resolveUrl(clipboardUrl)
      } else {
        setUrl('')
        setFileName('')
        setStep('enter_url')
        setTimeout(() => urlInputRef.current?.focus(), 50)
      }
    }
  }, [show, clipboardUrl, settings])

  const detectCat = (name: string): FileCategory => {
    const ext = name.split('.').pop()?.toLowerCase() || ''
    for (const [cat, exts] of Object.entries(CATEGORY_EXTENSIONS)) {
      if (exts.includes(ext)) return cat as FileCategory
    }
    return 'general'
  }

  const resolveUrl = async (urlToResolve: string) => {
    const targetUrl = urlToResolve.trim()
    if (!targetUrl) return
    setResolving(true)
    setError('')
    try {
      const info = await window.api.resolveUrl(targetUrl)
      setFileInfo({ size: info.fileSize, name: info.fileName })
      setFileName(info.fileName)
      setCategory(detectCat(info.fileName))
    } catch (err: any) {
      const fallback = targetUrl.split('/').pop()?.split('?')[0] || 'file'
      setFileName(fallback)
      setCategory(detectCat(fallback))
      setError(err.message || 'Error resolving file info')
    } finally {
      setResolving(false)
    }
  }

  const handleUrlSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!url.trim()) return
    setStep('file_info')
    resolveUrl(url)
  }

  const handleStartDownload = async () => {
    if (!url.trim()) return
    try {
      const item = await window.api.addDownload({
        url: url.trim(),
        fileName: fileName || undefined,
        savePath: savePath || undefined,
        category,
        startImmediately: true,
      })
      setShowAddDialog(false)
      window.api.openProgressWindow(item.id)
    } catch (err: any) {
      setError(err.message || 'Failed to start download')
    }
  }

  const handleDownloadLater = async () => {
    if (!url.trim()) return
    try {
      await window.api.addDownload({
        url: url.trim(),
        fileName: fileName || undefined,
        savePath: savePath || undefined,
        category,
        startImmediately: false,
      })
      setShowAddDialog(false)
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

  return (
    <Dialog
      open={show}
      onClose={() => setShowAddDialog(false)}
      title={step === 'enter_url' ? t('dialogs.addDownload', 'Enter new address to download') : t('dialogs.addDownload', 'Download File Info')}
      width="max-w-xl"
      footer={
        step === 'enter_url' ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setShowAddDialog(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRight size={13} />}
              onClick={() => handleUrlSubmit()}
              disabled={!url.trim()}
            >
              OK (Enter)
            </Button>
          </>
        ) : (
          <div className="flex items-center justify-between w-full">
            <Button variant="ghost" size="sm" onClick={() => setShowAddDialog(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<Clock size={12} />}
                onClick={handleDownloadLater}
                disabled={!url.trim()}
              >
                {t('progress.downloadLater', 'Download Later')}
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={<Play size={12} fill="currentColor" />}
                onClick={handleStartDownload}
                disabled={!url.trim()}
                loading={resolving}
              >
                {t('progress.startDownload', 'Start Download')}
              </Button>
            </div>
          </div>
        )
      }
    >
      {step === 'enter_url' && (
        <form onSubmit={handleUrlSubmit} className="space-y-3 py-1">
          <div className="flex items-center gap-2">
            <span className="w-14 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Address:</span>
            <input
              ref={urlInputRef}
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/file.zip"
              className="flex-1 h-8 px-2.5 text-xs rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-white font-mono outline-none focus:border-black dark:focus:border-white"
            />
          </div>
          <p className="text-xxs text-zinc-500 pl-16">
            Press <kbd className="px-1 py-0.5 bg-zinc-200 dark:bg-surface-600 rounded font-mono font-bold">Enter</kbd> to fetch specifications.
          </p>
        </form>
      )}

      {step === 'file_info' && (
        <div className="flex items-stretch gap-3 py-1">
          {/* Left File Preview Card */}
          <div className="w-28 flex-shrink-0 bg-zinc-50 dark:bg-surface-800/80 border border-zinc-200 dark:border-surface-700 rounded-lg p-2 flex flex-col items-center justify-center text-center shadow-xs">
            <FileTypeIcon fileName={displayName} size={42} />
            <div className="mt-1.5 w-full">
              <span className="block text-xs font-bold text-zinc-900 dark:text-white font-mono truncate">
                {resolving ? 'Checking...' : fileInfo && fileInfo.size > 0 ? formatBytes(fileInfo.size) : 'Unknown size'}
              </span>
              <span className="block text-xxs text-zinc-500 dark:text-zinc-400 font-medium truncate uppercase tracking-tight">
                {catInfo.label}
              </span>
            </div>
          </div>

          {/* Right Inputs */}
          <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2 text-xs">
            {/* Row 1: URL */}
            <div className="flex items-center gap-2">
              <span className="w-14 text-zinc-500 dark:text-zinc-400 font-medium flex-shrink-0">URL:</span>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') resolveUrl(url)
                }}
                className="flex-1 h-7 px-2 text-xs rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-800 dark:text-zinc-200 font-mono outline-none focus:border-black dark:focus:border-white"
              />
            </div>

            {/* Row 2: Category */}
            <div className="flex items-center gap-2">
              <span className="w-14 text-zinc-500 dark:text-zinc-400 font-medium flex-shrink-0">Category:</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FileCategory)}
                className="h-7 px-2 text-xs rounded bg-white dark:bg-surface-700 border border-zinc-300 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none cursor-pointer flex-1"
              >
                <option value="general">General</option>
                <option value="compressed">Compressed</option>
                <option value="video">Video</option>
                <option value="music">Music</option>
                <option value="document">Documents</option>
                <option value="program">Programs</option>
              </select>
            </div>

            {/* Row 3: Save To */}
            <div className="flex items-center gap-2">
              <span className="w-14 text-zinc-500 dark:text-zinc-400 font-medium flex-shrink-0">Save to:</span>
              <div className="flex-1 flex gap-1 min-w-0">
                <input
                  type="text"
                  value={savePath ? `${savePath}\\${fileName}` : fileName}
                  onChange={(e) => {
                    const val = e.target.value
                    const parts = val.split('\\')
                    setFileName(parts.pop() || '')
                    setSavePath(parts.join('\\'))
                  }}
                  className="flex-1 h-7 px-2 text-xs rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none focus:border-black dark:focus:border-white truncate font-mono"
                />
                <button
                  type="button"
                  onClick={handleBrowse}
                  className="px-2 h-7 rounded border border-zinc-300 dark:border-surface-600 bg-zinc-100 dark:bg-surface-800 hover:bg-zinc-200 dark:hover:bg-surface-700 text-zinc-800 dark:text-zinc-200 font-bold cursor-pointer transition-colors"
                >
                  <FolderOpen size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  )
}
