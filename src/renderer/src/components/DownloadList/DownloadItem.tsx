import type { DownloadItem as DLItem } from '@shared/types'
import { formatBytes, formatSpeed, formatTime } from '@renderer/utils/format'
import ProgressBar from '@renderer/components/common/ProgressBar'
import clsx from 'clsx'
import { Film, Music, FileText, AppWindow, Archive, FileDown } from 'lucide-react'

const categoryIcons: Record<string, any> = {
  video: Film, music: Music, document: FileText,
  program: AppWindow, compressed: Archive, general: FileDown,
}

interface Props {
  download: DLItem
  isSelected: boolean
  onClick: (e: React.MouseEvent) => void
  onDoubleClick: () => void
  onContextMenu: (e: React.MouseEvent) => void
}

const statusColors: Record<string, string> = {
  downloading: 'bg-black text-white dark:bg-white dark:text-black font-semibold',
  completed: 'bg-zinc-100 text-zinc-700 dark:bg-surface-700 dark:text-zinc-300 border border-zinc-200 dark:border-surface-600',
  paused: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700',
  failed: 'bg-zinc-100 text-red-600 dark:bg-zinc-900 dark:text-red-400 border border-red-200 dark:border-red-900/60',
  queued: 'bg-zinc-100 text-zinc-600 dark:bg-surface-700 dark:text-zinc-400 border border-zinc-200 dark:border-surface-600',
  cancelled: 'bg-zinc-100 text-zinc-500 dark:bg-surface-800 dark:text-zinc-500',
  pending: 'bg-zinc-100 text-zinc-500 dark:bg-surface-800 dark:text-zinc-500',
  resolving: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200',
  scheduled: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200',
  merging: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200',
}

export default function DownloadItem({ download, isSelected, onClick, onDoubleClick, onContextMenu }: Props) {
  const Icon = categoryIcons[download.category] || FileDown

  return (
    <div
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      className={clsx(
        'flex items-center px-3 py-2 border-b border-zinc-100 dark:border-surface-800 cursor-pointer transition-colors duration-100 select-none',
        isSelected
          ? 'bg-zinc-100 dark:bg-surface-700 border-zinc-300 dark:border-surface-500'
          : 'hover:bg-zinc-50 dark:hover:bg-surface-900/60'
      )}
    >
      {/* Category Icon */}
      <div className="w-8 flex-shrink-0">
        <Icon size={15} className={clsx(
          download.status === 'completed' ? 'text-zinc-400 dark:text-zinc-500' :
          download.status === 'downloading' ? 'text-black dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
        )} />
      </div>

      {/* File Name */}
      <div className="flex-1 min-w-[200px] px-1.5">
        <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate" title={download.fileName}>
          {download.fileName}
        </p>
        <p className="text-xxs text-zinc-400 dark:text-zinc-500 truncate mt-0.5" title={download.url}>
          {download.url}
        </p>
      </div>

      {/* Size */}
      <div className="w-24 px-1.5 text-xs text-zinc-600 dark:text-zinc-400 font-mono">
        {download.fileSize > 0 ? formatBytes(download.fileSize) : '—'}
      </div>

      {/* Progress */}
      <div className="w-36 px-1.5">
        <div className="flex items-center gap-2">
          <ProgressBar
            progress={download.progress}
            height={5}
            animated={download.status === 'downloading'}
            variant="striped"
          />
          <span className="text-xxs text-zinc-600 dark:text-zinc-400 w-10 text-right font-mono">
            {download.progress > 0 ? `${download.progress.toFixed(1)}%` : '—'}
          </span>
        </div>
      </div>

      {/* Speed */}
      <div className="w-24 px-1.5 text-xs text-zinc-600 dark:text-zinc-400 font-mono">
        {download.status === 'downloading' ? formatSpeed(download.speed) : '—'}
      </div>

      {/* Time Remaining */}
      <div className="w-20 px-1.5 text-xs text-zinc-600 dark:text-zinc-400 font-mono">
        {download.status === 'downloading' ? formatTime(download.timeRemaining) : '—'}
      </div>

      {/* Status */}
      <div className="w-20 px-1.5 text-right">
        <span className={clsx(
          'inline-block text-xxs font-medium px-2 py-0.5 rounded capitalize',
          statusColors[download.status] || statusColors.pending
        )}>
          {download.status}
        </span>
      </div>
    </div>
  )
}
