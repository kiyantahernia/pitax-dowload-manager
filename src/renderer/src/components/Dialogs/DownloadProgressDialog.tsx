import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import Dialog from '@renderer/components/common/Dialog'
import Button from '@renderer/components/common/Button'
import ProgressBar from '@renderer/components/common/ProgressBar'
import { formatBytes, formatSpeed, formatTime } from '@renderer/utils/format'
import { Pause, Play, XCircle, ChevronDown, ChevronUp } from 'lucide-react'
import clsx from 'clsx'

type ProgressTab = 'status' | 'limiter' | 'options'

export default function DownloadProgressDialog() {
  const { t } = useTranslation()
  const downloadId = useUIStore((s) => s.showProgressDialog)
  const setShowProgressDialog = useUIStore((s) => s.setShowProgressDialog)
  const downloads = useDownloadStore((s) => s.downloads)
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.updateSettings)

  const [activeTab, setActiveTab] = useState<ProgressTab>('status')
  const [showDetails, setShowDetails] = useState(true)
  const [limiterEnabled, setLimiterEnabled] = useState(settings.speedLimit > 0)
  const [limitSpeedKB, setLimitSpeedKB] = useState(Math.max(50, Math.floor(settings.speedLimit / 1024) || 500))

  // Completion options
  const [openWhenDone, setOpenWhenDone] = useState(false)
  const [exitWhenDone, setExitWhenDone] = useState(false)
  const openedRef = useRef<string | null>(null)

  const dl = downloadId ? downloads.find((d) => d.id === downloadId) : null

  useEffect(() => {
    if (dl && dl.status === 'completed' && openWhenDone && openedRef.current !== dl.id) {
      openedRef.current = dl.id
      window.api.openFile(`${dl.savePath}/${dl.fileName}`)
    }
  }, [dl, openWhenDone])

  if (!dl) return null

  const isActive = dl.status === 'downloading'
  const isPaused = dl.status === 'paused'
  const isCompleted = dl.status === 'completed'
  const percentText = dl.fileSize > 0 ? `${dl.progress.toFixed(1)}%` : '—'
  const windowTitle = `${percentText} ${dl.fileName}`

  const applySpeedLimit = () => {
    const limit = limiterEnabled ? limitSpeedKB * 1024 : 0
    updateSettings({ speedLimit: limit })
  }

  return (
    <Dialog
      open={!!downloadId}
      onClose={() => setShowProgressDialog(null)}
      title={windowTitle}
      width="max-w-xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer font-medium px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-surface-700 transition-colors"
          >
            {showDetails ? (
              <>
                <ChevronUp size={14} /> &lt;&lt; {t('progress.hideDetails', 'Hide details')}
              </>
            ) : (
              <>
                <ChevronDown size={14} /> &gt;&gt; {t('progress.showDetails', 'Show details')}
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            {(isActive || isPaused) && (
              <Button
                variant={isPaused ? 'primary' : 'secondary'}
                size="sm"
                icon={isPaused ? <Play size={13} /> : <Pause size={13} />}
                onClick={() => {
                  if (isPaused) window.api.resumeDownload(dl.id)
                  else window.api.pauseDownload(dl.id)
                }}
              >
                {isPaused ? t('common.resume') : t('common.pause')}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={<XCircle size={13} />}
              onClick={() => {
                if (!isCompleted) window.api.cancelDownload(dl.id)
                setShowProgressDialog(null)
              }}
            >
              {isCompleted ? t('common.close', 'Close') : t('common.cancel')}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex border-b border-zinc-200 dark:border-surface-700 mb-3 -mt-1 select-none">
        <button
          onClick={() => setActiveTab('status')}
          className={clsx(
            'px-3.5 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer',
            activeTab === 'status'
              ? 'border-black text-black dark:border-white dark:text-white bg-zinc-50 dark:bg-surface-800'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
          )}
        >
          {t('progress.downloadStatus', 'Download status')}
        </button>
        <button
          onClick={() => setActiveTab('limiter')}
          className={clsx(
            'px-3.5 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer',
            activeTab === 'limiter'
              ? 'border-black text-black dark:border-white dark:text-white bg-zinc-50 dark:bg-surface-800'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
          )}
        >
          {t('progress.speedLimiter', 'Speed Limiter')}
        </button>
        <button
          onClick={() => setActiveTab('options')}
          className={clsx(
            'px-3.5 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer',
            activeTab === 'options'
              ? 'border-black text-black dark:border-white dark:text-white bg-zinc-50 dark:bg-surface-800'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
          )}
        >
          {t('progress.optionsOnCompletion', 'Options on completion')}
        </button>
      </div>

      {/* Tab 1: Download status */}
      {activeTab === 'status' && (
        <div className="space-y-3">
          <div className="bg-zinc-100 dark:bg-surface-900 border border-zinc-200 dark:border-surface-700 px-2.5 py-1.5 rounded text-xxs font-mono text-zinc-700 dark:text-zinc-300 truncate select-all">
            {dl.url}
          </div>

          <div className="bg-zinc-50 dark:bg-surface-900/60 border border-zinc-200 dark:border-surface-700 rounded-lg p-3 text-xs space-y-1.5 select-text">
            <div className="grid grid-cols-[130px_1fr] items-center">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">{t('progress.status')}:</span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {isActive
                  ? 'Receiving data...'
                  : dl.status === 'paused'
                  ? 'Paused'
                  : dl.status === 'completed'
                  ? 'Completed'
                  : dl.status}
              </span>
            </div>

            <div className="grid grid-cols-[130px_1fr] items-center">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">{t('progress.fileSize')}:</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                {dl.fileSize > 0 ? formatBytes(dl.fileSize) : 'Unknown'}
              </span>
            </div>

            <div className="grid grid-cols-[130px_1fr] items-center">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">{t('progress.downloaded')}:</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                {formatBytes(dl.downloadedBytes)} {dl.fileSize > 0 && `( ${dl.progress.toFixed(2)} % )`}
              </span>
            </div>

            <div className="grid grid-cols-[130px_1fr] items-center">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">{t('progress.speed')}:</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-mono font-medium">
                {isActive ? formatSpeed(dl.speed) : '0 B/sec'}
              </span>
            </div>

            <div className="grid grid-cols-[130px_1fr] items-center">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">{t('progress.eta')}:</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                {isActive ? formatTime(dl.timeRemaining) : '—'}
              </span>
            </div>

            <div className="grid grid-cols-[130px_1fr] items-center">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">{t('progress.resume')}:</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                {dl.resumable ? 'Yes' : 'No'}
              </span>
            </div>
          </div>

          <div className="pt-1">
            <ProgressBar
              progress={dl.progress}
              height={12}
              animated={isActive}
              variant="striped"
              showLabel
            />
          </div>

          {showDetails && (
            <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-surface-700">
              <p className="text-xxs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Start positions and download progress by connections
              </p>

              <div className="w-full h-5 rounded bg-zinc-200 dark:bg-surface-700 border border-zinc-300 dark:border-surface-600 relative overflow-hidden flex">
                {dl.segments && dl.segments.length > 0 ? (
                  dl.segments.map((seg, idx) => {
                    const segTotal = Math.max(1, seg.endByte - seg.startByte + 1)
                    const segPct = Math.min(100, Math.max(0, (seg.downloadedBytes / segTotal) * 100))
                    const segWidthRatio = dl.fileSize > 0 ? (segTotal / dl.fileSize) * 100 : 100 / dl.segments.length

                    return (
                      <div
                        key={seg.id}
                        className="h-full border-r border-zinc-400 dark:border-surface-500 relative bg-zinc-300/40 dark:bg-surface-800"
                        style={{ width: `${segWidthRatio}%` }}
                        title={`Connection #${idx + 1}: ${formatBytes(seg.downloadedBytes)} of ${formatBytes(segTotal)} (${segPct.toFixed(0)}%)`}
                      >
                        <div
                          className="h-full bg-black dark:bg-white transition-all duration-200"
                          style={{ width: `${segPct}%` }}
                        />
                      </div>
                    )
                  })
                ) : (
                  <div
                    className="h-full bg-black dark:bg-white transition-all duration-200"
                    style={{ width: `${dl.progress}%` }}
                  />
                )}
              </div>

              <div className="border border-zinc-200 dark:border-surface-700 rounded overflow-hidden">
                <div className="grid grid-cols-[36px_110px_1fr] bg-zinc-100 dark:bg-surface-800 text-xxs font-bold text-zinc-600 dark:text-zinc-300 px-2 py-1 border-b border-zinc-200 dark:border-surface-700">
                  <span>N.</span>
                  <span>Downloaded</span>
                  <span>Info</span>
                </div>
                <div className="max-h-28 overflow-y-auto font-mono text-xxs divide-y divide-zinc-100 dark:divide-surface-750">
                  {dl.segments && dl.segments.length > 0 ? (
                    dl.segments.map((seg, idx) => (
                      <div
                        key={seg.id}
                        className="grid grid-cols-[36px_110px_1fr] px-2 py-1 items-center bg-white dark:bg-surface-900 hover:bg-zinc-50 dark:hover:bg-surface-850"
                      >
                        <span className="text-zinc-500 font-bold">{idx + 1}</span>
                        <span className="text-zinc-800 dark:text-zinc-200">
                          {formatBytes(seg.downloadedBytes)}
                        </span>
                        <span className="text-zinc-900 dark:text-white truncate">
                          {seg.status === 'completed'
                            ? 'Completed'
                            : seg.status === 'downloading'
                            ? 'Receiving data...'
                            : seg.status === 'paused'
                            ? 'Paused'
                            : 'Connecting...'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="grid grid-cols-[36px_110px_1fr] px-2 py-1 items-center bg-white dark:bg-surface-900">
                      <span className="text-zinc-500 font-bold">1</span>
                      <span className="text-zinc-800 dark:text-zinc-200">{formatBytes(dl.downloadedBytes)}</span>
                      <span className="text-zinc-900 dark:text-white">
                        {isActive ? 'Receiving data...' : dl.status}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Speed Limiter */}
      {activeTab === 'limiter' && (
        <div className="space-y-4 py-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer font-medium text-zinc-800 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={limiterEnabled}
              onChange={(e) => setLimiterEnabled(e.target.checked)}
              className="accent-black dark:accent-white w-4 h-4 rounded cursor-pointer"
            />
            {t('limiter.useSpeedLimiter', 'Use Speed Limiter')}
          </label>

          <div className="flex items-center gap-2 pl-6">
            <span className="text-zinc-600 dark:text-zinc-400">Maximum download speed:</span>
            <input
              type="number"
              min={10}
              max={100000}
              step={50}
              value={limitSpeedKB}
              onChange={(e) => setLimitSpeedKB(Math.max(10, parseInt(e.target.value) || 0))}
              disabled={!limiterEnabled}
              className="w-24 h-8 px-2 text-xs text-center rounded border border-zinc-300 dark:border-surface-600 bg-white dark:bg-surface-800 text-zinc-900 dark:text-zinc-100 disabled:opacity-50 font-mono"
            />
            <span className="text-zinc-500 font-medium">KBytes/sec</span>
          </div>

          <div className="pl-6 pt-2">
            <Button variant="secondary" size="sm" onClick={applySpeedLimit}>
              {t('common.apply', 'Apply')}
            </Button>
          </div>
        </div>
      )}

      {/* Tab 3: Options on completion */}
      {activeTab === 'options' && (
        <div className="space-y-3 py-2 text-xs text-zinc-800 dark:text-zinc-200">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={openWhenDone}
              onChange={(e) => setOpenWhenDone(e.target.checked)}
              className="accent-black dark:accent-white w-4 h-4 rounded cursor-pointer"
            />
            <span>Open/run the file when completed</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={exitWhenDone}
              onChange={(e) => setExitWhenDone(e.target.checked)}
              className="accent-black dark:accent-white w-4 h-4 rounded cursor-pointer"
            />
            <span>Exit PitaXDM when download finishes</span>
          </label>
        </div>
      )}
    </Dialog>
  )
}
