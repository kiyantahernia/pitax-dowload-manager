import { formatSpeed } from '@renderer/utils/format'
import { useTranslation } from 'react-i18next'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { Activity, CheckCircle, Clock, Gauge } from 'lucide-react'

export default function StatusBar() {
  const { t } = useTranslation()
  const downloads = useDownloadStore((s) => s.downloads)

  const active = downloads.filter((d) => d.status === 'downloading')
  const queued = downloads.filter((d) => d.status === 'queued')
  const completed = downloads.filter((d) => d.status === 'completed')
  const totalSpeed = active.reduce((sum, d) => sum + d.speed, 0)

  return (
    <div className="h-7 flex items-center px-4 text-xs border-t
                    bg-zinc-50 dark:bg-surface-900 border-zinc-200 dark:border-surface-700
                    text-zinc-600 dark:text-zinc-400 select-none transition-colors">
      <div className="flex items-center gap-1.5 font-mono">
        <Gauge size={12} className="text-zinc-800 dark:text-zinc-200" />
        <span className="font-semibold text-zinc-900 dark:text-white">{formatSpeed(totalSpeed)}</span>
      </div>
      <div className="mx-3 w-px h-3 bg-zinc-200 dark:bg-surface-700" />
      <div className="flex items-center gap-4 text-xxs">
        <span className="flex items-center gap-1">
          <Activity size={11} className="text-zinc-700 dark:text-zinc-300" />
          {t('status.active')}: <span className="font-semibold text-zinc-900 dark:text-white">{active.length}</span>
        </span>
        <span className="flex items-center gap-1">
          <Clock size={11} className="text-zinc-500 dark:text-zinc-400" />
          {t('status.queued')}: <span className="font-semibold text-zinc-900 dark:text-white">{queued.length}</span>
        </span>
        <span className="flex items-center gap-1">
          <CheckCircle size={11} className="text-zinc-500 dark:text-zinc-400" />
          {t('status.completed')}: <span className="font-semibold text-zinc-900 dark:text-white">{completed.length}</span>
        </span>
      </div>
    </div>
  )
}
