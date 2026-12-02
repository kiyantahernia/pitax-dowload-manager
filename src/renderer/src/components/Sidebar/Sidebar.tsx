import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useDownloadStore } from '@renderer/stores/downloadStore'
import { CATEGORY_INFO } from '@shared/constants'
import type { FileCategory } from '@shared/types'
import clsx from 'clsx'
import {
  FolderDown, Film, Music, FileText, AppWindow, Archive,
  CheckCircle, ListOrdered, ChevronLeft, ChevronRight
} from 'lucide-react'

const iconMap: Record<string, any> = {
  FolderDown, Film, Music, FileText, AppWindow, Archive,
}

export default function Sidebar() {
  const { t } = useTranslation()
  const selectedCategory = useUIStore((s) => s.selectedCategory)
  const setSelectedCategory = useUIStore((s) => s.setSelectedCategory)
  const collapsed = useUIStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const downloads = useDownloadStore((s) => s.downloads)

  const categories = Object.entries(CATEGORY_INFO) as [FileCategory, typeof CATEGORY_INFO[keyof typeof CATEGORY_INFO]][]
  const finishedCount = downloads.filter((d) => d.status === 'completed').length
  const queuedCount = downloads.filter((d) => d.status === 'queued' || d.status === 'downloading').length

  const getCategoryCount = (cat: FileCategory) => {
    if (cat === 'general') return downloads.length
    return downloads.filter((d) => d.category === cat).length
  }

  return (
    <div className={clsx(
      'flex flex-col border-r border-zinc-200 dark:border-surface-700 bg-zinc-50 dark:bg-surface-900 transition-all duration-200',
      collapsed ? 'w-12' : 'w-52'
    )}>
      {/* Category List */}
      <div className="flex-1 py-2 overflow-y-auto">
        <div className="px-2 space-y-0.5">
          {categories.map(([key, info]) => {
            const IconComp = iconMap[info.icon] || FolderDown
            const count = getCategoryCount(key)
            const isActive = selectedCategory === key

            return (
              <button
                key={key}
                onClick={() => setSelectedCategory(key)}
                className={clsx(
                  'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-all duration-150 cursor-pointer',
                  isActive
                    ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-surface-800 hover:text-black dark:hover:text-white'
                )}
              >
                <IconComp size={14} className={isActive ? 'text-white dark:text-black' : ''} />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left truncate">{t(`sidebar.${key}`)}</span>
                    {count > 0 && (
                      <span className={clsx(
                        'text-xxs px-1.5 py-0.5 rounded-full font-mono font-medium',
                        isActive
                          ? 'bg-zinc-800 text-white dark:bg-zinc-200 dark:text-black'
                          : 'bg-zinc-200 dark:bg-surface-700 text-zinc-600 dark:text-zinc-400'
                      )}>
                        {count}
                      </span>
                    )}
                  </>
                )}
              </button>
            )
          })}
        </div>

        <div className="mx-3 my-2 h-px bg-zinc-200 dark:bg-surface-700" />

        {/* Finished */}
        <div className="px-2 space-y-0.5">
          <button
            onClick={() => setSelectedCategory('finished')}
            className={clsx(
              'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-all duration-150 cursor-pointer',
              selectedCategory === 'finished'
                ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-surface-800 hover:text-black dark:hover:text-white'
            )}
          >
            <CheckCircle size={14} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{t('sidebar.finished')}</span>
                {finishedCount > 0 && (
                  <span className={clsx(
                    'text-xxs px-1.5 py-0.5 rounded-full font-mono font-medium',
                    selectedCategory === 'finished'
                      ? 'bg-zinc-800 text-white dark:bg-zinc-200 dark:text-black'
                      : 'bg-zinc-200 dark:bg-surface-700 text-zinc-600 dark:text-zinc-400'
                  )}>
                    {finishedCount}
                  </span>
                )}
              </>
            )}
          </button>

          {/* Queued / Active */}
          <button
            onClick={() => setSelectedCategory('queued')}
            className={clsx(
              'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-all duration-150 cursor-pointer',
              selectedCategory === 'queued'
                ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-surface-800 hover:text-black dark:hover:text-white'
            )}
          >
            <ListOrdered size={14} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{t('sidebar.queued')}</span>
                {queuedCount > 0 && (
                  <span className={clsx(
                    'text-xxs px-1.5 py-0.5 rounded-full font-mono font-medium',
                    selectedCategory === 'queued'
                      ? 'bg-zinc-800 text-white dark:bg-zinc-200 dark:text-black'
                      : 'bg-zinc-200 dark:bg-surface-700 text-zinc-600 dark:text-zinc-400'
                  )}>
                    {queuedCount}
                  </span>
                )}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapse Toggle */}
      <div className="p-2 border-t border-zinc-200 dark:border-surface-700">
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center p-1 rounded-md text-zinc-500 hover:bg-zinc-200 dark:hover:bg-surface-800 transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>
    </div>
  )
}
