/// <reference types="vite/client" />

import type {
  AddDownloadRequest,
  BatchDownloadRequest,
  ScheduleRequest,
  AppSettings,
  DownloadItem,
  DownloadProgressUpdate,
  ResolvedFileInfo,
  AppStats,
} from '../../shared/types'

declare global {
  interface Window {
    api: {
      // Download operations
      addDownload: (req: AddDownloadRequest) => Promise<DownloadItem>
      pauseDownload: (id: string) => Promise<void>
      resumeDownload: (id: string) => Promise<void>
      cancelDownload: (id: string) => Promise<void>
      deleteDownload: (id: string, deleteFile?: boolean) => Promise<void>
      retryDownload: (id: string) => Promise<void>
      pauseAll: () => Promise<void>
      resumeAll: () => Promise<void>
      addBatchDownloads: (req: BatchDownloadRequest) => Promise<void>
      scheduleDownload: (req: ScheduleRequest) => Promise<void>
      resolveUrl: (url: string) => Promise<ResolvedFileInfo>

      // State
      getDownloads: () => Promise<DownloadItem[]>
      getSettings: () => Promise<AppSettings>
      updateSettings: (settings: Partial<AppSettings>) => Promise<void>
      getStats: () => Promise<AppStats>

      // Dialogs & Shell
      selectDirectory: () => Promise<string | null>
      openFile: (filePath: string) => Promise<void>
      openFolder: (folderPath: string) => Promise<void>

      // Window
      minimizeWindow: () => void
      maximizeWindow: () => void
      closeWindow: () => void
      closeCurrentWindow: () => void
      openProgressWindow: (id: string) => void
      openDownloadCompleteWindow: (data: { downloadId: string; fileName: string; filePath: string; fileSize: number }) => void
      getDownloadInfoData: (reqId: string) => Promise<{
        url: string
        fileName?: string
        fileSize?: number
        mime?: string
        referrer?: string
        headers?: Record<string, string>
      } | null>
      isMaximized: () => Promise<boolean>

      // Events
      onDownloadProgress: (cb: (data: DownloadProgressUpdate) => void) => () => void
      onDownloadCompleted: (cb: (data: DownloadItem) => void) => () => void
      onDownloadFailed: (cb: (data: DownloadItem) => void) => () => void
      onDownloadAdded: (cb: (data: DownloadItem) => void) => () => void
      onDownloadRemoved: (cb: (data: { id: string }) => void) => () => void
      onDownloadStatusChanged: (cb: (data: { id: string; status: string }) => void) => () => void
      onClipboardUrl: (cb: (url: string) => void) => () => void
      onSettingsChanged: (cb: (settings: AppSettings) => void) => () => void
    }
  }
}

export {}
