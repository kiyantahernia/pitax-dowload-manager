import { useState, useEffect } from 'react'
import { Minus, Square, X, Sun, Moon } from 'lucide-react'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import BrandLogo from '@renderer/components/common/BrandLogo'

export default function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false)
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.updateSettings)

  useEffect(() => {
    window.api.isMaximized().then(setIsMaximized)
  }, [])

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains('dark')
    const nextTheme = isDark ? 'light' : 'dark'
    updateSettings({ theme: nextTheme })
  }

  return (
    <div className="titlebar-drag h-8 flex items-center justify-between select-none
                    bg-white dark:bg-surface-900 border-b border-zinc-200 dark:border-surface-700
                    text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* App Title */}
      <div className="flex items-center gap-2 px-3">
        <BrandLogo size={15} className="text-black dark:text-white" />
        <span className="text-xs font-semibold tracking-wide text-zinc-900 dark:text-white">PitaXDM</span>
      </div>

      {/* Window Controls */}
      <div className="titlebar-no-drag flex items-center h-full">
        {/* Quick Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="h-full px-2.5 flex items-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-surface-700 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
          title="Toggle Light / Dark Theme"
        >
          {settings.theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
        </button>

        <button
          onClick={() => window.api.minimizeWindow()}
          className="h-full px-3 flex items-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-surface-700 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
          title="Minimize"
        >
          <Minus size={13} />
        </button>
        <button
          onClick={() => {
            window.api.maximizeWindow()
            setIsMaximized(!isMaximized)
          }}
          className="h-full px-3 flex items-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-surface-700 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
          title={isMaximized ? 'Restore' : 'Maximize'}
        >
          <Square size={11} />
        </button>
        <button
          onClick={() => window.api.closeWindow()}
          className="h-full px-3 flex items-center text-zinc-600 dark:text-zinc-400 hover:bg-red-500 hover:text-white transition-colors cursor-pointer"
          title="Close"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
