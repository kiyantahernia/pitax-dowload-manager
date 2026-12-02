import { useEffect } from 'react'
import { useIpc } from '@renderer/hooks/useIpc'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import MainLayout from '@renderer/components/Layout/MainLayout'
import DownloadInfoWindow from '@renderer/components/Standalone/DownloadInfoWindow'
import ProgressWindow from '@renderer/components/Standalone/ProgressWindow'
import DownloadCompleteWindow from '@renderer/components/Standalone/DownloadCompleteWindow'

export default function App() {
  const setDownloads = useDownloadStore((s) => s.setDownloads)
  const loadSettings = useSettingsStore((s) => s.loadSettings)

  // Subscribe to IPC events
  useIpc()

  // Load initial data
  useEffect(() => {
    loadSettings()
    window.api.getDownloads().then(setDownloads).catch(console.error)
  }, [loadSettings, setDownloads])

  // Route by window parameter
  const searchParams = new URLSearchParams(window.location.search)
  const windowMode = searchParams.get('window')

  if (windowMode === 'download-info') {
    return <DownloadInfoWindow />
  }

  if (windowMode === 'progress') {
    return <ProgressWindow />
  }

  if (windowMode === 'download-complete') {
    return <DownloadCompleteWindow />
  }

  return <MainLayout />
}
