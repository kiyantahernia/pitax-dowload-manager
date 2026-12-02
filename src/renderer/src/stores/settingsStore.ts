import { create } from 'zustand'
import type { AppSettings } from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/constants'
import i18n from '@renderer/i18n'

interface SettingsState {
  settings: AppSettings
  loaded: boolean

  // Actions
  loadSettings: () => Promise<void>
  updateSettings: (update: Partial<AppSettings>) => Promise<void>
  setSettings: (settings: AppSettings) => void
  applyTheme: (theme: AppSettings['theme']) => void
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS } as AppSettings,
  loaded: false,

  loadSettings: async () => {
    try {
      const settings = await window.api.getSettings()
      set({ settings, loaded: true })
      get().applyTheme(settings.theme)
      i18n.changeLanguage(settings.language)
      // Set document direction for RTL
      document.documentElement.dir = settings.language === 'fa' ? 'rtl' : 'ltr'
    } catch (err) {
      console.error('Failed to load settings:', err)
      set({ loaded: true })
    }
  },

  updateSettings: async (update) => {
    const current = get().settings
    const merged = { ...current, ...update }
    set({ settings: merged })

    // Apply side-effects
    if (update.theme) {
      get().applyTheme(update.theme)
    }
    if (update.language) {
      i18n.changeLanguage(update.language)
      document.documentElement.dir = update.language === 'fa' ? 'rtl' : 'ltr'
    }

    try {
      await window.api.updateSettings(update)
    } catch (err) {
      console.error('Failed to save settings:', err)
      // Rollback
      set({ settings: current })
    }
  },

  setSettings: (settings) => {
    set({ settings })
    get().applyTheme(settings.theme)
    i18n.changeLanguage(settings.language)
    document.documentElement.dir = settings.language === 'fa' ? 'rtl' : 'ltr'
  },

  applyTheme: (theme) => {
    const root = document.documentElement
    let effectiveTheme = theme
    if (theme === 'system') {
      effectiveTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
    }

    if (effectiveTheme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
    }
  },
}))
