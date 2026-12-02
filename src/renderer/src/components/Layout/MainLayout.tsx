import TitleBar from './TitleBar'
import Toolbar from '@renderer/components/Toolbar/Toolbar'
import Sidebar from '@renderer/components/Sidebar/Sidebar'
import DownloadList from '@renderer/components/DownloadList/DownloadList'
import StatusBar from '@renderer/components/StatusBar/StatusBar'
import AddUrlDialog from '@renderer/components/Dialogs/AddUrlDialog'
import DownloadProgressDialog from '@renderer/components/Dialogs/DownloadProgressDialog'
import BatchDownloadDialog from '@renderer/components/Dialogs/BatchDownloadDialog'
import SchedulerDialog from '@renderer/components/Dialogs/SchedulerDialog'
import SettingsDialog from '@renderer/components/Settings/SettingsDialog'

export default function MainLayout() {
  return (
    <div className="h-screen flex flex-col bg-zinc-100 dark:bg-surface-950 text-zinc-900 dark:text-zinc-100 overflow-hidden select-none">
      {/* Title Bar */}
      <TitleBar />

      {/* Toolbar */}
      <Toolbar />

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <Sidebar />

        {/* Download List */}
        <DownloadList />
      </div>

      {/* Status Bar */}
      <StatusBar />

      {/* Dialogs */}
      <AddUrlDialog />
      <DownloadProgressDialog />
      <BatchDownloadDialog />
      <SchedulerDialog />
      <SettingsDialog />
    </div>
  )
}
