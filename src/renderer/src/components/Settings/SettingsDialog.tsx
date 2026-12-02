import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useUIStore } from '@renderer/stores/uiStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import Dialog from '@renderer/components/common/Dialog'
import Button from '@renderer/components/common/Button'
import Toggle from '@renderer/components/common/Toggle'
import type { AppSettings } from '@shared/types'
import { FolderOpen, Palette, Download, Wifi, Info } from 'lucide-react'
import BrandLogo from '@renderer/components/common/BrandLogo'
import clsx from 'clsx'

type Tab = 'general' | 'downloads' | 'connection' | 'about'

export default function SettingsDialog() {
  const { t } = useTranslation()
  const show = useUIStore((s) => s.showSettingsDialog)
  const setShowSettingsDialog = useUIStore((s) => s.setShowSettingsDialog)
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.updateSettings)

  const [tab, setTab] = useState<Tab>('general')
  const [draft, setDraft] = useState<AppSettings>(settings)

  useEffect(() => {
    if (show) setDraft(settings)
  }, [show, settings])

  const handleSave = async () => {
    await updateSettings(draft)
    setShowSettingsDialog(false)
  }

  const update = (key: keyof AppSettings, value: any) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  const tabs: { key: Tab; icon: any; label: string }[] = [
    { key: 'general', icon: Palette, label: t('settings.general') },
    { key: 'downloads', icon: Download, label: t('settings.downloads') },
    { key: 'connection', icon: Wifi, label: t('settings.connection') },
    { key: 'about', icon: Info, label: t('settings.about') },
  ]

  return (
    <Dialog
      open={show}
      onClose={() => setShowSettingsDialog(false)}
      title={t('settings.title')}
      width="max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => setShowSettingsDialog(false)}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={handleSave}>{t('common.save')}</Button>
        </>
      }
    >
      <div className="flex gap-4 min-h-[320px]">
        {/* Tab Sidebar */}
        <div className="w-36 space-y-0.5 flex-shrink-0">
          {tabs.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={clsx(
                'w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer',
                tab === key
                  ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-surface-700 hover:text-black dark:hover:text-white'
              )}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 space-y-4">
          {tab === 'general' && (
            <>
              <SettingRow label={t('settings.language')} desc={t('settings.languageDesc')}>
                <select
                  value={draft.language}
                  onChange={(e) => update('language', e.target.value)}
                  className="h-8 px-2.5 text-xs rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none"
                >
                  <option value="en">English</option>
                  <option value="fa">فارسی</option>
                </select>
              </SettingRow>
              <SettingRow label={t('settings.theme')} desc={t('settings.themeDesc')}>
                <select
                  value={draft.theme}
                  onChange={(e) => update('theme', e.target.value)}
                  className="h-8 px-2.5 text-xs rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none"
                >
                  <option value="dark">Dark (مشکی)</option>
                  <option value="light">Light (سفید)</option>
                  <option value="system">System (سیستم)</option>
                </select>
              </SettingRow>
              <SettingRow label={t('settings.minimizeToTray')} desc={t('settings.minimizeToTrayDesc')}>
                <Toggle checked={draft.minimizeToTray} onChange={(v) => update('minimizeToTray', v)} />
              </SettingRow>
              <SettingRow label={t('settings.notifications')} desc={t('settings.notificationsDesc')}>
                <Toggle checked={draft.showNotifications} onChange={(v) => update('showNotifications', v)} />
              </SettingRow>
              <SettingRow label={t('settings.clipboardMonitor')} desc={t('settings.clipboardMonitorDesc')}>
                <Toggle checked={draft.clipboardMonitor} onChange={(v) => update('clipboardMonitor', v)} />
              </SettingRow>
            </>
          )}

          {tab === 'downloads' && (
            <>
              <SettingRow label={t('settings.downloadDir')} desc={t('settings.downloadDirDesc')}>
                <div className="flex gap-2 w-full">
                  <input
                    type="text"
                    value={draft.downloadDir}
                    onChange={(e) => update('downloadDir', e.target.value)}
                    className="flex-1 h-8 px-2.5 text-xs rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FolderOpen size={12} />}
                    onClick={async () => { const d = await window.api.selectDirectory(); if (d) update('downloadDir', d) }}
                  >
                    {''}
                  </Button>
                </div>
              </SettingRow>
              <SettingRow label={t('settings.autoStart')} desc={t('settings.autoStartDesc')}>
                <Toggle checked={draft.autoStartDownload} onChange={(v) => update('autoStartDownload', v)} />
              </SettingRow>
            </>
          )}

          {tab === 'connection' && (
            <>
              <SettingRow label={t('settings.maxParallel')} desc={t('settings.maxParallelDesc')}>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={draft.maxParallelDownloads}
                  onChange={(e) => update('maxParallelDownloads', parseInt(e.target.value) || 3)}
                  className="w-16 h-8 px-2.5 text-xs text-center rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none"
                />
              </SettingRow>
              <SettingRow label={t('settings.defaultSegments')} desc={t('settings.defaultSegmentsDesc')}>
                <input
                  type="number"
                  min={1}
                  max={32}
                  value={draft.defaultSegments}
                  onChange={(e) => update('defaultSegments', parseInt(e.target.value) || 8)}
                  className="w-16 h-8 px-2.5 text-xs text-center rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none"
                />
              </SettingRow>
              <SettingRow label={t('settings.speedLimit')} desc={t('settings.speedLimitDesc')}>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={Math.floor(draft.speedLimit / 1024)}
                    onChange={(e) => update('speedLimit', (parseInt(e.target.value) || 0) * 1024)}
                    className="w-20 h-8 px-2.5 text-xs text-center rounded bg-zinc-100 dark:bg-surface-700 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100 outline-none"
                  />
                  <span className="text-xs text-zinc-500">KB/s (0 = ∞)</span>
                </div>
              </SettingRow>
              <SettingRow label={t('settings.autoRetry')} desc={t('settings.autoRetryDesc')}>
                <Toggle checked={draft.autoRetry} onChange={(v) => update('autoRetry', v)} />
              </SettingRow>
            </>
          )}

          {tab === 'about' && (
            <div className="text-center py-6 space-y-3">
              <div className="flex justify-center">
                <BrandLogo size={52} badged />
              </div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">PitaXDM v1.1.0</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Multi-threaded download manager for Windows</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-4">
                Built with Electron, React, TypeScript, and Chrome extension support.
              </p>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  )
}

function SettingRow({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 border-b border-zinc-100 dark:border-surface-750/50 pb-2">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{label}</p>
        {desc && <p className="text-xxs text-zinc-500 dark:text-zinc-400 mt-0.5">{desc}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}
