import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import Dialog from '@renderer/components/common/Dialog'
import Button from '@renderer/components/common/Button'

export default function SchedulerDialog() {
  const { t } = useTranslation()
  const show = useUIStore((s) => s.showSchedulerDialog)
  const setShowSchedulerDialog = useUIStore((s) => s.setShowSchedulerDialog)
  const selectedIds = useDownloadStore((s) => s.selectedIds)

  const now = new Date()
  const [startDate, setStartDate] = useState(now.toISOString().slice(0, 16))
  const [endDate, setEndDate] = useState('')

  const handleSchedule = async () => {
    const startTime = new Date(startDate).getTime()
    const endTime = endDate ? new Date(endDate).getTime() : undefined

    for (const id of selectedIds) {
      await window.api.scheduleDownload({ id, startTime, endTime })
    }
    setShowSchedulerDialog(false)
  }

  return (
    <Dialog
      open={show}
      onClose={() => setShowSchedulerDialog(false)}
      title={t('dialogs.scheduler')}
      width="max-w-sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => setShowSchedulerDialog(false)}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={handleSchedule} disabled={selectedIds.size === 0}>
            {t('dialogs.schedule')} ({selectedIds.size})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 block">
            {t('dialogs.startTime')}
          </label>
          <input
            type="datetime-local"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full h-8 px-3 text-xs rounded-lg bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600
                       text-zinc-900 dark:text-zinc-100 outline-none focus:border-black dark:focus:border-white transition-colors"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5 block">
            {t('dialogs.endTime')} ({t('common.optional')})
          </label>
          <input
            type="datetime-local"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full h-8 px-3 text-xs rounded-lg bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600
                       text-zinc-900 dark:text-zinc-100 outline-none focus:border-black dark:focus:border-white transition-colors"
          />
        </div>
        {selectedIds.size === 0 && (
          <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
            {t('dialogs.selectDownloadsFirst')}
          </p>
        )}
      </div>
    </Dialog>
  )
}
