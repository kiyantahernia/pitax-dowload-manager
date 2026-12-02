import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { useUIStore, type SortField } from '@renderer/stores/uiStore'
import DownloadItem from './DownloadItem'
import ContextMenu from './ContextMenu'
import { ArrowUpDown } from 'lucide-react'
import BrandLogo from '@renderer/components/common/BrandLogo'
import clsx from 'clsx'

export default function DownloadList() {
  const { t } = useTranslation()
  const downloads = useDownloadStore((s) => s.downloads)
  const selectedCategory = useUIStore((s) => s.selectedCategory)
  const searchQuery = useUIStore((s) => s.searchQuery)
  const sortField = useUIStore((s) => s.sortField)
  const sortDirection = useUIStore((s) => s.sortDirection)
  const setSort = useUIStore((s) => s.setSort)
  const selectDownload = useDownloadStore((s) => s.selectDownload)
  const selectedIds = useDownloadStore((s) => s.selectedIds)
  const setShowProgressDialog = useUIStore((s) => s.setShowProgressDialog)

  const [contextMenu, setContextMenu] = useState<{
    x: number; y: number; downloadId: string
  } | null>(null)

  // Filter by category
  const filtered = useMemo(() => {
    let list = downloads
    if (selectedCategory === 'finished') {
      list = list.filter((d) => d.status === 'completed')
    } else if (selectedCategory === 'queued') {
      list = list.filter((d) => d.status === 'queued' || d.status === 'downloading')
    } else if (selectedCategory !== 'general') {
      list = list.filter((d) => d.category === selectedCategory)
    }
    // Filter by search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      list = list.filter((d) => d.fileName.toLowerCase().includes(q) || d.url.toLowerCase().includes(q))
    }
    return list
  }, [downloads, selectedCategory, searchQuery])

  // Sort
  const sorted = useMemo(() => {
    const arr = [...filtered]
    arr.sort((a, b) => {
      let cmp = 0
      switch (sortField) {
        case 'fileName': cmp = a.fileName.localeCompare(b.fileName); break
        case 'fileSize': cmp = a.fileSize - b.fileSize; break
        case 'progress': cmp = a.progress - b.progress; break
        case 'speed': cmp = a.speed - b.speed; break
        case 'timeRemaining': cmp = a.timeRemaining - b.timeRemaining; break
        case 'createdAt': cmp = a.createdAt - b.createdAt; break
        default: cmp = a.createdAt - b.createdAt
      }
      return sortDirection === 'asc' ? cmp : -cmp
    })
    return arr
  }, [filtered, sortField, sortDirection])

  const columns: { key: SortField; label: string; width: string }[] = [
    { key: 'fileName', label: t('downloads.fileName'), width: 'flex-1 min-w-[200px]' },
    { key: 'fileSize', label: t('downloads.size'), width: 'w-24' },
    { key: 'progress', label: t('downloads.progress'), width: 'w-36' },
    { key: 'speed', label: t('downloads.speed'), width: 'w-24' },
    { key: 'timeRemaining', label: t('downloads.timeLeft'), width: 'w-20' },
  ]

  return (
    <div className="flex flex-col flex-1 overflow-hidden bg-white dark:bg-surface-950 transition-colors" onClick={() => setContextMenu(null)}>
      {/* Column Headers */}
      <div className="flex items-center px-3 py-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-surface-700 bg-zinc-50 dark:bg-surface-900 select-none">
        <div className="w-8" /> {/* Icon col */}
        {columns.map((col) => (
          <button
            key={col.key}
            onClick={() => setSort(col.key)}
            className={clsx(
              'flex items-center gap-1 px-1.5 hover:text-black dark:hover:text-white transition-colors cursor-pointer',
              col.width,
              sortField === col.key && 'text-black dark:text-white font-bold'
            )}
          >
            {col.label}
            {sortField === col.key && <ArrowUpDown size={10} />}
          </button>
        ))}
        <div className="w-20 px-1.5 text-right">{t('downloads.status')}</div>
      </div>

      {/* Download Items */}
      <div className="flex-1 overflow-y-auto">
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-zinc-400 dark:text-zinc-500 gap-3">
            <BrandLogo size={46} className="text-zinc-300 dark:text-surface-600" />
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{t('downloads.empty')}</p>
            <p className="text-xxs text-zinc-400 dark:text-zinc-500">{t('downloads.emptyHint')}</p>
          </div>
        ) : (
          sorted.map((download) => (
            <DownloadItem
              key={download.id}
              download={download}
              isSelected={selectedIds.has(download.id)}
              onClick={(e) => selectDownload(download.id, e.ctrlKey || e.metaKey)}
              onDoubleClick={() => {
                if (download.status === 'completed') {
                  window.api.openFile(download.savePath + '/' + download.fileName)
                } else {
                  setShowProgressDialog(download.id)
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                selectDownload(download.id)
                setContextMenu({ x: e.clientX, y: e.clientY, downloadId: download.id })
              }}
            />
          ))
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          downloadId={contextMenu.downloadId}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  )
}
