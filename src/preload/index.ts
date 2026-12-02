import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { IPC } from '../shared/constants'
import type {
  AddDownloadRequest,
  BatchDownloadRequest,
  ScheduleRequest,
  AppSettings,
  DownloadItem,
  DownloadProgressUpdate,
  ResolvedFileInfo,
  AppStats,
} from '../shared/types'

function createListener<T>(channel: string) {
  return (callback: (data: T) => void) => {
    const handler = (_event: IpcRendererEvent, data: T) => callback(data)
    ipcRenderer.on(channel, handler)
    return () => {
      ipcRenderer.removeListener(channel, handler)
    }
  }
}

const api = {
  addDownload: (req: AddDownloadRequest): Promise<DownloadItem> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_ADD, req),

  pauseDownload: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_PAUSE, id),

  resumeDownload: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_RESUME, id),

  cancelDownload: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_CANCEL, id),

  deleteDownload: (id: string, deleteFile?: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_DELETE, id, deleteFile),

  retryDownload: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_RETRY, id),

  pauseAll: (): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_PAUSE_ALL),

  resumeAll: (): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_RESUME_ALL),

  addBatchDownloads: (req: BatchDownloadRequest): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_ADD_BATCH, req),

  scheduleDownload: (req: ScheduleRequest): Promise<void> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_SCHEDULE, req),

  resolveUrl: (url: string): Promise<ResolvedFileInfo> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_RESOLVE_URL, url),

  getDownloads: (): Promise<DownloadItem[]> =>
    ipcRenderer.invoke(IPC.STORE_GET_DOWNLOADS),

  getSettings: (): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.STORE_GET_SETTINGS),

  updateSettings: (settings: Partial<AppSettings>): Promise<void> =>
    ipcRenderer.invoke(IPC.STORE_UPDATE_SETTINGS, settings),

  getStats: (): Promise<AppStats> =>
    ipcRenderer.invoke(IPC.STORE_GET_STATS),

  selectDirectory: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC.DIALOG_SELECT_DIR),

  openFile: (filePath: string): Promise<void> =>
    ipcRenderer.invoke(IPC.SHELL_OPEN_FILE, filePath),

  openFolder: (folderPath: string): Promise<void> =>
    ipcRenderer.invoke(IPC.SHELL_OPEN_FOLDER, folderPath),

  minimizeWindow: () => ipcRenderer.send(IPC.WINDOW_MINIMIZE),
  maximizeWindow: () => ipcRenderer.send(IPC.WINDOW_MAXIMIZE),
  closeWindow: () => ipcRenderer.send(IPC.WINDOW_CLOSE),
  closeCurrentWindow: () => ipcRenderer.send(IPC.WINDOW_CLOSE_CURRENT),
  openProgressWindow: (id: string) => ipcRenderer.send(IPC.WINDOW_OPEN_PROGRESS, id),
  openDownloadCompleteWindow: (data: { downloadId: string; fileName: string; filePath: string; fileSize: number }) =>
    ipcRenderer.send(IPC.WINDOW_OPEN_COMPLETE, data),
  getDownloadInfoData: (reqId: string): Promise<{
    url: string
    fileName?: string
    fileSize?: number
    mime?: string
    referrer?: string
    headers?: Record<string, string>
  } | null> => ipcRenderer.invoke(IPC.WINDOW_GET_INFO_DATA, reqId),
  isMaximized: (): Promise<boolean> => ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED),

  onDownloadProgress: createListener<DownloadProgressUpdate>(IPC.DOWNLOAD_PROGRESS),
  onDownloadCompleted: createListener<DownloadItem>(IPC.DOWNLOAD_COMPLETED),
  onDownloadFailed: createListener<DownloadItem>(IPC.DOWNLOAD_FAILED),
  onDownloadAdded: createListener<DownloadItem>(IPC.DOWNLOAD_ADDED),
  onDownloadRemoved: createListener<{ id: string }>(IPC.DOWNLOAD_REMOVED),
  onDownloadStatusChanged: createListener<{ id: string; status: string }>(IPC.DOWNLOAD_STATUS_CHANGED),
  onClipboardUrl: createListener<string>(IPC.CLIPBOARD_URL_DETECTED),
  onSettingsChanged: createListener<AppSettings>(IPC.SETTINGS_CHANGED),
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api
