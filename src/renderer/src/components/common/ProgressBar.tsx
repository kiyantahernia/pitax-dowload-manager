import clsx from 'clsx'

interface ProgressBarProps {
  progress: number // 0-100
  height?: number
  animated?: boolean
  showLabel?: boolean
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'striped'
  className?: string
}

export default function ProgressBar({
  progress,
  height = 8,
  animated = false,
  showLabel = false,
  variant = 'striped',
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0))

  return (
    <div className={clsx('relative w-full select-none', className)}>
      <div
        className="w-full rounded overflow-hidden bg-zinc-200 border border-zinc-300 dark:bg-zinc-800 dark:border-zinc-700 p-0.5"
        style={{ height: height + 4 }}
      >
        <div
          className={clsx(
            'h-full rounded-sm transition-all duration-200 ease-out',
            'bg-black dark:bg-white',
            variant === 'striped' && animated && clamped > 0 && clamped < 100 && 'progress-striped animate-progress'
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="absolute right-1 -top-5 text-xs font-mono font-bold text-zinc-900 dark:text-white">
          {clamped.toFixed(1)}%
        </span>
      )}
    </div>
  )
}
