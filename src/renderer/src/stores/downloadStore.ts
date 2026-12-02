import { create } from 'zustand'
import type { DownloadItem, DownloadProgressUpdate, FileCategory } from '@shared/types'

interface DownloadState {
  downloads: DownloadItem[]
  selectedIds: Set<string>

  // Actions
  setDownloads: (downloads: DownloadItem[]) => void
  addDownload: (download: DownloadItem) => void
  updateDownload: (id: string, update: Partial<DownloadItem>) => void
  removeDownload: (id: string) => void
  updateProgress: (update: DownloadProgressUpdate) => void

  // Selection
  selectDownload: (id: string, multi?: boolean) => void
  selectRange: (id: string, allIds: string[]) => void
  clearSelection: () => void
  selectAll: () => void

  // Derived
  getActiveDownloads: () => DownloadItem[]
  getCompletedDownloads: () => DownloadItem[]
  getByCategory: (category: FileCategory) => DownloadItem[]
  getSelected: () => DownloadItem[]
}

export const useDownloadStore = create<DownloadState>((set, get) => ({
  downloads: [],
  selectedIds: new Set(),

  setDownloads: (downloads) => set({ downloads }),

  addDownload: (download) =>
    set((state) => ({
      downloads: [download, ...state.downloads],
    })),

  updateDownload: (id, update) =>
    set((state) => ({
      downloads: state.downloads.map((d) =>
        d.id === id ? { ...d, ...update } : d
      ),
    })),

  removeDownload: (id) =>
    set((state) => ({
      downloads: state.downloads.filter((d) => d.id !== id),
      selectedIds: (() => {
        const next = new Set(state.selectedIds)
        next.delete(id)
        return next
      })(),
    })),

  updateProgress: (update) =>
    set((state) => ({
      downloads: state.downloads.map((d) =>
        d.id === update.id
          ? {
              ...d,
              downloadedBytes: update.downloadedBytes,
              speed: update.speed,
              averageSpeed: update.averageSpeed,
              timeRemaining: update.timeRemaining,
              progress: update.progress,
              segments: update.segments,
              status: update.status,
            }
          : d
      ),
    })),

  selectDownload: (id, multi = false) =>
    set((state) => {
      if (multi) {
        const next = new Set(state.selectedIds)
        if (next.has(id)) {
          next.delete(id)
        } else {
          next.add(id)
        }
        return { selectedIds: next }
      }
      return { selectedIds: new Set([id]) }
    }),

  selectRange: (id, allIds) =>
    set((state) => {
      if (state.selectedIds.size === 0) {
        return { selectedIds: new Set([id]) }
      }
      const lastSelected = Array.from(state.selectedIds).pop()!
      const startIdx = allIds.indexOf(lastSelected)
      const endIdx = allIds.indexOf(id)
      if (startIdx === -1 || endIdx === -1) {
        return { selectedIds: new Set([id]) }
      }
      const min = Math.min(startIdx, endIdx)
      const max = Math.max(startIdx, endIdx)
      const rangeIds = allIds.slice(min, max + 1)
      return { selectedIds: new Set([...state.selectedIds, ...rangeIds]) }
    }),

  clearSelection: () => set({ selectedIds: new Set() }),

  selectAll: () =>
    set((state) => ({
      selectedIds: new Set(state.downloads.map((d) => d.id)),
    })),

  getActiveDownloads: () =>
    get().downloads.filter(
      (d) => d.status === 'downloading' || d.status === 'resolving' || d.status === 'merging'
    ),

  getCompletedDownloads: () =>
    get().downloads.filter((d) => d.status === 'completed'),

  getByCategory: (category) =>
    category === 'general'
      ? get().downloads
      : get().downloads.filter((d) => d.category === category),

  getSelected: () => {
    const { downloads, selectedIds } = get()
    return downloads.filter((d) => selectedIds.has(d.id))
  },
}))
