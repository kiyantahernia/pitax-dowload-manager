import { create } from 'zustand'
import type { FileCategory } from '@shared/types'

export type SortField = 'fileName' | 'fileSize' | 'progress' | 'speed' | 'timeRemaining' | 'status' | 'createdAt'
export type SortDirection = 'asc' | 'desc'

interface UIState {
  // Sidebar
  selectedCategory: FileCategory | 'finished' | 'queued'
  sidebarCollapsed: boolean

  // Selection & Dialogs
  showAddDialog: boolean
  showSettingsDialog: boolean
  showBatchDialog: boolean
  showSchedulerDialog: boolean
  showProgressDialog: string | null // download ID or null

  // Filtering & Sorting
  searchQuery: string
  sortField: SortField
  sortDirection: SortDirection

  // Clipboard
  clipboardUrl: string | null

  // Actions
  setSelectedCategory: (category: FileCategory | 'finished' | 'queued') => void
  toggleSidebar: () => void
  setShowAddDialog: (show: boolean, url?: string) => void
  setShowSettingsDialog: (show: boolean) => void
  setShowBatchDialog: (show: boolean) => void
  setShowSchedulerDialog: (show: boolean) => void
  setShowProgressDialog: (id: string | null) => void
  setSearchQuery: (query: string) => void
  setSort: (field: SortField) => void
  setClipboardUrl: (url: string | null) => void
}

export const useUIStore = create<UIState>((set, get) => ({
  selectedCategory: 'general',
  sidebarCollapsed: false,

  showAddDialog: false,
  showSettingsDialog: false,
  showBatchDialog: false,
  showSchedulerDialog: false,
  showProgressDialog: null,

  searchQuery: '',
  sortField: 'createdAt',
  sortDirection: 'desc',

  clipboardUrl: null,

  setSelectedCategory: (category) => set({ selectedCategory: category }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  setShowAddDialog: (show, url) =>
    set({ showAddDialog: show, clipboardUrl: url || null }),

  setShowSettingsDialog: (show) => set({ showSettingsDialog: show }),
  setShowBatchDialog: (show) => set({ showBatchDialog: show }),
  setShowSchedulerDialog: (show) => set({ showSchedulerDialog: show }),
  setShowProgressDialog: (id) => set({ showProgressDialog: id }),
  setSearchQuery: (query) => set({ searchQuery: query }),

  setSort: (field) =>
    set((s) => ({
      sortField: field,
      sortDirection:
        s.sortField === field
          ? s.sortDirection === 'asc'
            ? 'desc'
            : 'asc'
          : 'desc',
    })),

  setClipboardUrl: (url) => set({ clipboardUrl: url }),
}))
