import { useEffect } from 'react'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useUIStore } from '@renderer/stores/uiStore'

/**
 * Subscribe to all IPC events from the main process.
 * Should be called once in the root App component.
 */
export function useIpc(): void {
  const updateProgress = useDownloadStore((s) => s.updateProgress)
  const updateDownload = useDownloadStore((s) => s.updateDownload)
  const addDownload = useDownloadStore((s) => s.addDownload)
  const removeDownload = useDownloadStore((s) => s.removeDownload)
  const setSettings = useSettingsStore((s) => s.setSettings)
  const setShowAddDialog = useUIStore((s) => s.setShowAddDialog)

  useEffect(() => {
    // Download progress updates
    const offProgress = window.api.onDownloadProgress((data) => {
      updateProgress(data)
    })

    // Download completed
    const offCompleted = window.api.onDownloadCompleted((data) => {
      updateDownload(data.id, {
        ...data,
        status: 'completed',
      })
    })

    // Download failed
    const offFailed = window.api.onDownloadFailed((data) => {
      updateDownload(data.id, {
        ...data,
        status: 'failed',
      })
    })

    // New download added (e.g., from browser integration)
    const offAdded = window.api.onDownloadAdded((data) => {
      addDownload(data)
    })

    // Download removed
    const offRemoved = window.api.onDownloadRemoved(({ id }) => {
      removeDownload(id)
    })

    // Download status changed
    const offStatus = window.api.onDownloadStatusChanged(({ id, status }) => {
      updateDownload(id, { status: status as any })
    })

    // Clipboard URL detected
    const offClipboard = window.api.onClipboardUrl((url) => {
      setShowAddDialog(true, url)
    })

    // Settings changed from main process
    const offSettings = window.api.onSettingsChanged((settings) => {
      setSettings(settings)
    })

    return () => {
      offProgress()
      offCompleted()
      offFailed()
      offAdded()
      offRemoved()
      offStatus()
      offClipboard()
      offSettings()
    }
  }, [updateProgress, updateDownload, addDownload, removeDownload, setSettings, setShowAddDialog])
}
