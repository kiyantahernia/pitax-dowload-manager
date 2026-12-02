import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import Dialog from '@renderer/components/common/Dialog'
import Button from '@renderer/components/common/Button'
import { FolderOpen } from 'lucide-react'

export default function BatchDownloadDialog() {
  const { t } = useTranslation()
  const show = useUIStore((s) => s.showBatchDialog)
  const setShowBatchDialog = useUIStore((s) => s.setShowBatchDialog)
  const settings = useSettingsStore((s) => s.settings)

  const [text, setText] = useState('')
  const [savePath, setSavePath] = useState(settings.downloadDir)

  const urls = text.split('\n').map((l) => l.trim()).filter((l) => /^https?:\/\/.+/.test(l))
  const lineCount = text.split('\n').filter((l) => l.trim()).length

  const handleAdd = async () => {
    if (urls.length === 0) return
    await window.api.addBatchDownloads({ urls, savePath })
    setText('')
    setShowBatchDialog(false)
  }

  return (
    <Dialog
      open={show}
      onClose={() => setShowBatchDialog(false)}
      title={t('dialogs.batchDownload')}
      width="max-w-lg"
      footer={
        <>
          <span className="flex-1 text-xs text-zinc-500">
            {urls.length}/{lineCount} {t('dialogs.validUrls')}
          </span>
          <Button variant="ghost" onClick={() => setShowBatchDialog(false)}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={handleAdd} disabled={urls.length === 0}>
            {t('dialogs.addAll')} ({urls.length})
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('dialogs.batchPlaceholder')}
          rows={8}
          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600
                     text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none resize-none
                     focus:border-black dark:focus:border-white focus:ring-1 focus:ring-zinc-400/30 transition-colors font-mono"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={savePath}
            onChange={(e) => setSavePath(e.target.value)}
            className="flex-1 h-8 px-3 text-xs rounded-lg bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600
                       text-zinc-900 dark:text-zinc-100 outline-none focus:border-black dark:focus:border-white transition-colors"
          />
          <Button
            variant="secondary"
            size="sm"
            icon={<FolderOpen size={14} />}
            onClick={async () => { const d = await window.api.selectDirectory(); if (d) setSavePath(d) }}
          >
            {t('common.browse')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
