import { ReactNode, useEffect, useCallback } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  width?: string
  closeOnOverlay?: boolean
}

export default function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-lg',
  closeOnOverlay = true,
}: DialogProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    },
    [onClose]
  )

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, handleKeyDown])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-xs overlay-enter"
        onClick={closeOnOverlay ? onClose : undefined}
      />

      {/* Dialog Card */}
      <div
        className={clsx(
          'relative z-10 w-full mx-4 rounded-xl shadow-dialog dialog-enter overflow-hidden',
          'bg-white dark:bg-surface-800 border border-zinc-200 dark:border-surface-600 text-zinc-900 dark:text-zinc-100',
          width
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-200 dark:border-surface-600 bg-zinc-50 dark:bg-surface-900/70">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">{title}</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-surface-600 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 max-h-[75vh] overflow-y-auto">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-zinc-200 dark:border-surface-600 bg-zinc-50/60 dark:bg-surface-900/40">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
