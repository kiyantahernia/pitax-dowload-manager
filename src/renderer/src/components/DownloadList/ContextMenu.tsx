import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { useUIStore } from '@renderer/stores/uiStore'
import {
  Play, Pause, XCircle, Trash2, FolderOpen, FileDown,
  Copy, RotateCcw
} from 'lucide-react'

interface Props {
  x: number
  y: number
  downloadId: string
  onClose: () => void
}

export default function ContextMenu({ x, y, downloadId, onClose }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const downloads = useDownloadStore((s) => s.downloads)
  const setShowProgressDialog = useUIStore((s) => s.setShowProgressDialog)
  const dl = downloads.find((d) => d.id === downloadId)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  if (!dl) return null

  const isActive = dl.status === 'downloading'
  const isPaused = dl.status === 'paused'
  const isCompleted = dl.status === 'completed'
  const isFailed = dl.status === 'failed'

  const items = [
    ...(isActive ? [{
      icon: Pause, label: t('context.pause'),
      onClick: () => window.api.pauseDownload(downloadId)
    }] : []),
    ...(isPaused ? [{
      icon: Play, label: t('context.resume'),
      onClick: () => window.api.resumeDownload(downloadId)
    }] : []),
    ...(isFailed ? [{
      icon: RotateCcw, label: t('context.retry'),
      onClick: () => window.api.retryDownload(downloadId)
    }] : []),
    ...(!isCompleted && !isFailed ? [{
      icon: XCircle, label: t('context.cancel'),
      onClick: () => window.api.cancelDownload(downloadId)
    }] : []),
    { type: 'separator' as const },
    ...(isCompleted ? [{
      icon: FileDown, label: t('context.openFile'),
      onClick: () => window.api.openFile(dl.savePath + '/' + dl.fileName)
    }] : [{
      icon: FileDown, label: t('context.viewProgress'),
      onClick: () => setShowProgressDialog(downloadId)
    }]),
    {
      icon: FolderOpen, label: t('context.openFolder'),
      onClick: () => window.api.openFolder(dl.savePath + '/' + dl.fileName)
    },
    {
      icon: Copy, label: t('context.copyUrl'),
      onClick: () => navigator.clipboard.writeText(dl.url)
    },
    { type: 'separator' as const },
    {
      icon: Trash2, label: t('context.delete'),
      onClick: () => window.api.deleteDownload(downloadId, false),
      danger: true
    },
  ]

  const menuWidth = 200
  const menuHeight = items.length * 32
  const adjX = x + menuWidth > window.innerWidth ? x - menuWidth : x
  const adjY = y + menuHeight > window.innerHeight ? y - menuHeight : y

  return (
    <div
      ref={ref}
      className="fixed z-50 min-w-[190px] py-1 rounded-md shadow-2xl border
                 bg-white dark:bg-surface-800 border-zinc-200 dark:border-surface-600 animate-scale-in"
      style={{ left: adjX, top: adjY }}
    >
      {items.map((item, i) => {
        if ('type' in item && item.type === 'separator') {
          return <div key={i} className="my-1 h-px bg-zinc-200 dark:bg-surface-700" />
        }
        const { icon: Icon, label, onClick, danger } = item as any
        return (
          <button
            key={i}
            onClick={() => { onClick(); onClose() }}
            className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs transition-colors cursor-pointer
              ${danger ? 'text-red-500 hover:bg-zinc-100 dark:hover:bg-surface-700' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-surface-700 hover:text-black dark:hover:text-white'}`}
          >
            <Icon size={14} />
            {label}
          </button>
        )
      })}
    </div>
  )
}
