import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import ProgressBar from '@renderer/components/common/ProgressBar'
import { formatBytes, formatSpeed, formatTime } from '@renderer/utils/format'
import { Pause, Play, X, Minus, ChevronDown, ChevronUp } from 'lucide-react'
import BrandLogo from '@renderer/components/common/BrandLogo'
import clsx from 'clsx'

type ProgressTab = 'status' | 'limiter' | 'options'

export default function ProgressWindow() {
  const { t } = useTranslation()
  const searchParams = new URLSearchParams(window.location.search)
  const downloadId = searchParams.get('id') || ''

  const downloads = useDownloadStore((s) => s.downloads)
  const setDownloads = useDownloadStore((s) => s.setDownloads)
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.updateSettings)

  const [activeTab, setActiveTab] = useState<ProgressTab>('status')
  const [showDetails, setShowDetails] = useState(true)
  const [limiterEnabled, setLimiterEnabled] = useState(settings.speedLimit > 0)
  const [limitSpeedKB, setLimitSpeedKB] = useState(Math.max(50, Math.floor(settings.speedLimit / 1024) || 500))

  const [openWhenDone, setOpenWhenDone] = useState(false)
  const [exitWhenDone, setExitWhenDone] = useState(false)

  // Ensure download list is loaded
  useEffect(() => {
    window.api.getDownloads().then(setDownloads).catch(console.error)
  }, [setDownloads])

  const dl = downloads.find((d) => d.id === downloadId)

  if (!dl) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-white dark:bg-surface-900 text-zinc-700 dark:text-zinc-300 font-sans">
        <p className="text-xs">Connecting to download engine...</p>
      </div>
    )
  }

  const isActive = dl.status === 'downloading'
  const isPaused = dl.status === 'paused'
  const isCompleted = dl.status === 'completed'
  const percentText = dl.fileSize > 0 ? `${dl.progress.toFixed(1)}%` : '—'
  const titleText = `${percentText} ${dl.fileName}`

  const applySpeedLimit = () => {
    const limit = limiterEnabled ? limitSpeedKB * 1024 : 0
    updateSettings({ speedLimit: limit })
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-white dark:bg-surface-900 text-zinc-900 dark:text-zinc-100 select-none border border-zinc-300 dark:border-surface-600 overflow-hidden font-sans">
      {/* Title Bar */}
      <div className="titlebar-drag h-7 flex items-center justify-between px-3 bg-zinc-100 dark:bg-surface-950 border-b border-zinc-200 dark:border-surface-700">
        <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate pr-2 flex items-center gap-1.5">
          <BrandLogo size={14} className="text-zinc-900 dark:text-white flex-shrink-0" />
          <span className="truncate">{titleText}</span>
        </span>
        <div className="titlebar-no-drag flex items-center h-full">
          <button
            onClick={() => window.api.minimizeWindow()}
            className="px-2 h-full text-zinc-500 hover:text-black dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-surface-700 cursor-pointer"
          >
            <Minus size={12} />
          </button>
          <button
            onClick={() => window.api.closeCurrentWindow()}
            className="px-2 h-full text-zinc-500 hover:text-white hover:bg-red-500 cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="flex border-b border-zinc-200 dark:border-surface-700 select-none bg-zinc-50 dark:bg-surface-950">
        <button
          onClick={() => setActiveTab('status')}
          className={clsx(
            'px-3.5 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer',
            activeTab === 'status'
              ? 'border-black text-black dark:border-white dark:text-white bg-white dark:bg-surface-800'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-black dark:hover:text-white'
          )}
        >
          Download status
        </button>
        <button
          onClick={() => setActiveTab('limiter')}
          className={clsx(
            'px-3.5 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer',
            activeTab === 'limiter'
              ? 'border-black text-black dark:border-white dark:text-white bg-white dark:bg-surface-800'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-black dark:hover:text-white'
          )}
        >
          Speed Limiter
        </button>
        <button
          onClick={() => setActiveTab('options')}
          className={clsx(
            'px-3.5 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer',
            activeTab === 'options'
              ? 'border-black text-black dark:border-white dark:text-white bg-white dark:bg-surface-800'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-black dark:hover:text-white'
          )}
        >
          Options on completion
        </button>
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 p-3.5 overflow-y-auto space-y-3 text-xs">
        {activeTab === 'status' && (
          <>
            {/* URL Readout */}
            <div className="bg-zinc-100 dark:bg-surface-800 border border-zinc-200 dark:border-surface-700 px-2.5 py-1.5 rounded text-xxs font-mono text-zinc-700 dark:text-zinc-300 truncate select-all">
              {dl.url}
            </div>

            <div className="bg-zinc-50 dark:bg-surface-800/60 border border-zinc-200 dark:border-surface-700 rounded-lg p-2.5 space-y-1.5 text-xs">
              <div className="grid grid-cols-[130px_1fr] items-center">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Status:</span>
                <span className="font-bold text-zinc-900 dark:text-white">
                  {isActive ? 'Receiving data...' : dl.status === 'paused' ? 'Paused' : dl.status === 'completed' ? 'Completed' : dl.status}
                </span>
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">File size:</span>
                <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                  {dl.fileSize > 0 ? formatBytes(dl.fileSize) : 'Unknown'}
                </span>
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Downloaded:</span>
                <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                  {formatBytes(dl.downloadedBytes)} {dl.fileSize > 0 && `( ${dl.progress.toFixed(2)} % )`}
                </span>
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Transfer rate:</span>
                <span className="text-zinc-900 dark:text-zinc-100 font-mono font-bold">
                  {isActive ? formatSpeed(dl.speed) : '0 B/sec'}
                </span>
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Time left:</span>
                <span className="text-zinc-900 dark:text-zinc-100 font-mono">
                  {isActive ? formatTime(dl.timeRemaining) : '—'}
                </span>
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Resume capability:</span>
                <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                  {dl.resumable ? 'Yes' : 'No'}
                </span>
              </div>
            </div>

            <div className="pt-0.5">
              <ProgressBar
                progress={dl.progress}
                height={12}
                animated={isActive}
                variant="striped"
                showLabel
              />
            </div>

            {/* Buttons Row (Hide details, Pause, Cancel) */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowDetails(!showDetails)}
                className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white cursor-pointer font-medium px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-surface-800 transition-colors"
              >
                {showDetails ? <><ChevronUp size={13} /> &lt;&lt; Hide details</> : <><ChevronDown size={13} /> &gt;&gt; Show details</>}
              </button>

              <div className="flex items-center gap-2">
                {(isActive || isPaused) && (
                  <button
                    onClick={() => {
                      if (isPaused) window.api.resumeDownload(dl.id)
                      else window.api.pauseDownload(dl.id)
                    }}
                    className="h-7 px-3 rounded text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-900 dark:bg-surface-800 dark:text-white dark:hover:bg-surface-700 border border-zinc-300 dark:border-surface-600 cursor-pointer transition-colors flex items-center gap-1.5"
                  >
                    {isPaused ? <><Play size={12} /> Resume</> : <><Pause size={12} /> Pause</>}
                  </button>
                )}

                <button
                  onClick={() => {
                    if (!isCompleted) window.api.cancelDownload(dl.id)
                    window.api.closeCurrentWindow()
                  }}
                  className="h-7 px-3 rounded text-xs font-medium border border-zinc-300 dark:border-surface-600 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 dark:bg-surface-800 dark:text-zinc-300 dark:hover:bg-surface-700 cursor-pointer transition-colors"
                >
                  {isCompleted ? 'Close' : 'Cancel'}
                </button>
              </div>
            </div>

            {showDetails && (
              <div className="space-y-2 pt-1 border-t border-zinc-200 dark:border-surface-700">
                <p className="text-xxs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Start positions and download progress by connections
                </p>

                <div className="w-full h-5 rounded bg-zinc-200 dark:bg-surface-800 border border-zinc-300 dark:border-surface-600 relative overflow-hidden flex">
                  {dl.segments && dl.segments.length > 0 ? (
                    dl.segments.map((seg, idx) => {
                      const segTotal = Math.max(1, seg.endByte - seg.startByte + 1)
                      const segPct = Math.min(100, Math.max(0, (seg.downloadedBytes / segTotal) * 100))
                      const segWidthRatio = dl.fileSize > 0 ? (segTotal / dl.fileSize) * 100 : 100 / dl.segments.length

                      return (
                        <div
                          key={seg.id}
                          className="h-full border-r border-zinc-400 dark:border-surface-500 relative bg-zinc-300 dark:bg-surface-900"
                          style={{ width: `${segWidthRatio}%` }}
                          title={`Connection #${idx + 1}: ${formatBytes(seg.downloadedBytes)} (${segPct.toFixed(0)}%)`}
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

                {/* Connections Table */}
                <div className="border border-zinc-200 dark:border-surface-700 rounded overflow-hidden">
                  <div className="grid grid-cols-[36px_110px_1fr] bg-zinc-100 dark:bg-surface-800 text-xxs font-bold text-zinc-600 dark:text-zinc-300 px-2 py-1 border-b border-zinc-200 dark:border-surface-700">
                    <span>N.</span>
                    <span>Downloaded</span>
                    <span>Info</span>
                  </div>
                  <div className="max-h-24 overflow-y-auto font-mono text-xxs divide-y divide-zinc-100 dark:divide-surface-750">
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
                          <span className="text-zinc-900 dark:text-white font-medium truncate">
                            {seg.status === 'completed' ? 'Completed' :
                             seg.status === 'downloading' ? 'Receiving data...' :
                             seg.status === 'paused' ? 'Paused' : 'Connecting...'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="grid grid-cols-[36px_110px_1fr] px-2 py-1 items-center bg-white dark:bg-surface-900">
                        <span className="text-zinc-500 font-bold">1</span>
                        <span className="text-zinc-800 dark:text-zinc-200">{formatBytes(dl.downloadedBytes)}</span>
                        <span className="text-zinc-900 dark:text-white font-medium">
                          {isActive ? 'Receiving data...' : dl.status}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Tab 2: Speed Limiter */}
        {activeTab === 'limiter' && (
          <div className="space-y-4 py-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={limiterEnabled}
                onChange={(e) => setLimiterEnabled(e.target.checked)}
                className="w-4 h-4 rounded cursor-pointer"
              />
              <span>Use Speed Limiter</span>
            </label>

            <div className="flex items-center gap-2 pl-6">
              <span className="text-zinc-500 dark:text-zinc-400">Maximum download speed:</span>
              <input
                type="number"
                min={10}
                max={100000}
                step={50}
                value={limitSpeedKB}
                onChange={(e) => setLimitSpeedKB(Math.max(10, parseInt(e.target.value) || 0))}
                disabled={!limiterEnabled}
                className="w-24 h-7 px-2 text-xs text-center rounded border border-zinc-300 dark:border-surface-600 bg-white dark:bg-surface-800 text-zinc-900 dark:text-white font-mono"
              />
              <span className="text-zinc-500 font-medium">KB/sec</span>
            </div>

            <div className="pl-6 pt-2">
              <button
                onClick={applySpeedLimit}
                className="h-7 px-4 rounded text-xs font-semibold bg-black text-white dark:bg-white dark:text-black hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer transition-colors"
              >
                Apply
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Options on completion */}
        {activeTab === 'options' && (
          <div className="space-y-3 py-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={openWhenDone}
                onChange={(e) => setOpenWhenDone(e.target.checked)}
                className="w-4 h-4 rounded cursor-pointer"
              />
              <span>Open/run the file when completed</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={exitWhenDone}
                onChange={(e) => setExitWhenDone(e.target.checked)}
                className="w-4 h-4 rounded cursor-pointer"
              />
              <span>Exit PitaXDM when download finishes</span>
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
