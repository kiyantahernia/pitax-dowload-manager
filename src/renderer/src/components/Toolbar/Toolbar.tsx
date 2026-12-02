import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import {
  Plus, Play, PauseCircle, Trash2, Settings,
  CalendarClock, Search, ListPlus
} from 'lucide-react'
import Button from '@renderer/components/common/Button'

export default function Toolbar() {
  const { t } = useTranslation()
  const setShowAddDialog = useUIStore((s) => s.setShowAddDialog)
  const setShowSettingsDialog = useUIStore((s) => s.setShowSettingsDialog)
  const setShowBatchDialog = useUIStore((s) => s.setShowBatchDialog)
  const setShowSchedulerDialog = useUIStore((s) => s.setShowSchedulerDialog)
  const searchQuery = useUIStore((s) => s.searchQuery)
  const setSearchQuery = useUIStore((s) => s.setSearchQuery)
  const selectedIds = useDownloadStore((s) => s.selectedIds)
  const hasSelection = selectedIds.size > 0

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 border-b
                    bg-white dark:bg-surface-900 border-zinc-200 dark:border-surface-700
                    transition-colors">
      {/* Primary Actions */}
      <Button variant="primary" size="sm" icon={<Plus size={14} />}
              onClick={() => setShowAddDialog(true)}>
        {t('toolbar.addUrl')}
      </Button>
      <Button variant="secondary" size="sm" icon={<ListPlus size={14} />}
              onClick={() => setShowBatchDialog(true)} title={t('toolbar.batch')}>
        {t('toolbar.batch')}
      </Button>

      <div className="w-px h-5 bg-zinc-200 dark:bg-surface-700 mx-1" />

      {/* Download Controls (Pure Monochrome) */}
      <Button variant="ghost" size="sm" icon={<Play size={13} className="text-zinc-900 dark:text-white" />}
              onClick={() => window.api.resumeAll()} title={t('toolbar.resumeAll')}>
        {t('toolbar.resume')}
      </Button>
      <Button variant="ghost" size="sm" icon={<PauseCircle size={13} className="text-zinc-600 dark:text-zinc-300" />}
              onClick={() => window.api.pauseAll()} title={t('toolbar.pauseAll')}>
        {t('toolbar.pause')}
      </Button>
      <Button variant="ghost" size="sm" icon={<Trash2 size={13} className="text-zinc-600 dark:text-zinc-400" />}
              disabled={!hasSelection}
              onClick={() => {
                selectedIds.forEach((id) => window.api.deleteDownload(id))
              }}
              title={t('toolbar.delete')}>
        {t('toolbar.delete')}
      </Button>

      <div className="w-px h-5 bg-zinc-200 dark:bg-surface-700 mx-1" />

      <Button variant="ghost" size="sm" icon={<CalendarClock size={13} />}
              onClick={() => setShowSchedulerDialog(true)}
              title={t('toolbar.scheduler')}>
        {t('toolbar.scheduler')}
      </Button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Search */}
      <div className="relative">
        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('toolbar.search')}
          className="h-7 pl-8 pr-3 w-48 text-xs rounded-md
                     bg-zinc-100 dark:bg-surface-800 border border-zinc-200 dark:border-surface-600
                     text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500
                     focus:border-black dark:focus:border-white focus:ring-1 focus:ring-zinc-400/30 outline-none transition-colors"
        />
      </div>

      <Button variant="ghost" size="sm" icon={<Settings size={14} />}
              onClick={() => setShowSettingsDialog(true)} title={t('toolbar.settings')}>
        {''}
      </Button>
    </div>
  )
}
