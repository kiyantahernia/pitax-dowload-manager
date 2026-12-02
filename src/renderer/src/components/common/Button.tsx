import { ReactNode } from 'react'
import clsx from 'clsx'
import { Loader2 } from 'lucide-react'

interface ButtonProps {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  loading?: boolean
  disabled?: boolean
  title?: string
  className?: string
  type?: 'button' | 'submit'
}

export default function Button({
  children,
  onClick,
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  title,
  className,
  type = 'button',
}: ButtonProps) {
  const base = 'inline-flex items-center justify-center gap-1.5 font-medium rounded-md transition-all duration-150 select-none whitespace-nowrap cursor-pointer text-xs'

  const variants = {
    primary: 'bg-black text-white hover:bg-zinc-800 active:bg-zinc-900 border border-black dark:bg-white dark:text-black dark:hover:bg-zinc-200 dark:active:bg-zinc-300 dark:border-white shadow-sm font-semibold',
    secondary: 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200 active:bg-zinc-300 border border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 dark:border-zinc-700',
    ghost: 'text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white',
    danger: 'bg-zinc-100 text-red-600 hover:bg-red-50 border border-red-200 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40 dark:border-red-900/60',
  }

  const sizes = {
    sm: 'text-xxs px-2.5 py-1 h-7',
    md: 'text-xs px-3.5 py-1.5 h-8',
    lg: 'text-sm px-4 py-2 h-9',
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      className={clsx(
        base,
        variants[variant],
        sizes[size],
        (disabled || loading) && 'opacity-50 cursor-not-allowed pointer-events-none',
        className
      )}
    >
      {loading ? <Loader2 size={13} className="animate-spin" /> : icon}
      {children}
    </button>
  )
}
