import clsx from 'clsx'

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  disabled?: boolean
}

export default function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <label className={clsx('inline-flex items-center gap-2.5 cursor-pointer select-none', disabled && 'opacity-50 cursor-not-allowed')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={clsx(
          'relative w-9 h-5 rounded-full transition-colors duration-200 cursor-pointer border',
          checked
            ? 'bg-black border-black dark:bg-white dark:border-white'
            : 'bg-zinc-200 border-zinc-300 dark:bg-zinc-800 dark:border-zinc-700'
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full transition-transform duration-200',
            checked
              ? 'translate-x-4 bg-white dark:bg-black'
              : 'bg-zinc-500 dark:bg-zinc-400'
          )}
        />
      </button>
      {label && <span className="text-xs text-zinc-700 dark:text-zinc-300">{label}</span>}
    </label>
  )
}
