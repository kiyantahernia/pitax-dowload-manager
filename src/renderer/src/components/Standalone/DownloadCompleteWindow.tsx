import { useState } from 'react'
import { formatBytes } from '@renderer/utils/format'
import {
  X,
  FolderOpen,
  Play,
  FileCheck2,
} from 'lucide-react'
import BrandLogo from '@renderer/components/common/BrandLogo'

export default function DownloadCompleteWindow() {
  const searchParams = new URLSearchParams(window.location.search)
  const fileName = searchParams.get('fileName') || 'Unknown File'
  const filePath = searchParams.get('filePath') || ''
  const fileSize = parseInt(searchParams.get('fileSize') || '0', 10)

  const [dontShowAgain, setDontShowAgain] = useState(false)

  const folderPath = filePath.substring(0, filePath.lastIndexOf('\\')) || filePath.substring(0, filePath.lastIndexOf('/'))

  const handleOpenFile = () => {
    if (filePath) {
      window.api.openFile(filePath)
    }
    if (dontShowAgain) {
      window.api.updateSettings({ showNotifications: false })
    }
    window.api.closeCurrentWindow()
  }

  const handleOpenFolder = () => {
    if (filePath) {
      window.api.openFolder(filePath)
    }
    if (dontShowAgain) {
      window.api.updateSettings({ showNotifications: false })
    }
    window.api.closeCurrentWindow()
  }

  const handleClose = () => {
    if (dontShowAgain) {
      window.api.updateSettings({ showNotifications: false })
    }
    window.api.closeCurrentWindow()
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-white dark:bg-surface-900 text-zinc-900 dark:text-white select-none border border-zinc-300 dark:border-surface-600 overflow-hidden font-sans">
      {/* Title Bar */}
      <div className="titlebar-drag h-7 flex items-center justify-between px-3 bg-zinc-100 dark:bg-surface-950 border-b border-zinc-200 dark:border-surface-700">
        <span className="text-xs font-semibold text-zinc-900 dark:text-white tracking-wide flex items-center gap-1.5">
          <BrandLogo size={14} className="text-zinc-900 dark:text-white" />
          Download Complete
        </span>
        <button
          onClick={handleClose}
          className="titlebar-no-drag text-zinc-500 hover:text-black dark:hover:text-white p-1 rounded hover:bg-zinc-200 dark:hover:bg-surface-700 transition-colors cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 py-3 flex flex-col justify-between text-xs">
        {/* Success Icon + Message */}
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">
            <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-surface-800 border border-zinc-200 dark:border-surface-700 flex items-center justify-center">
              <FileCheck2 size={20} className="text-zinc-700 dark:text-zinc-200" />
            </div>
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-sm font-bold text-zinc-900 dark:text-white">
              Download completed successfully
            </p>
            <div className="space-y-0.5">
              <p className="text-xs text-zinc-600 dark:text-zinc-300 font-mono truncate" title={fileName}>
                {fileName}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono truncate" title={filePath}>
                {filePath}
              </p>
              {fileSize > 0 && (
                <p className="text-xs text-zinc-400 dark:text-zinc-500">
                  Size: <span className="font-bold text-zinc-600 dark:text-zinc-300">{formatBytes(fileSize)}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-500 dark:text-zinc-400 mt-2">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
            className="w-3.5 h-3.5 rounded cursor-pointer accent-zinc-900 dark:accent-white"
          />
          <span>Don't show this dialog again</span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-surface-700 mt-2">
          {/* Open File (Primary) */}
          <button
            onClick={handleOpenFile}
            className="h-7 px-4 rounded text-xs font-bold bg-black text-white hover:bg-zinc-800 border border-black dark:bg-white dark:text-black dark:hover:bg-zinc-200 dark:border-white shadow-sm cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <Play size={11} fill="currentColor" />
            Open
          </button>

          {/* Open Folder */}
          <button
            onClick={handleOpenFolder}
            className="h-7 px-3 rounded text-xs font-medium border border-zinc-300 dark:border-surface-600 bg-zinc-100 hover:bg-zinc-200 text-zinc-900 dark:bg-surface-800 dark:text-zinc-200 dark:hover:bg-surface-700 cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <FolderOpen size={12} />
            Open Folder
          </button>

          {/* Close */}
          <button
            onClick={handleClose}
            className="h-7 px-3 rounded text-xs text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-surface-800 hover:text-black dark:hover:text-white cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
