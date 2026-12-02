interface BrandLogoProps {
  size?: number
  className?: string
  badged?: boolean
}

export default function BrandLogo({ size = 18, className = '', badged = false }: BrandLogoProps) {
  if (badged) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-xl bg-white border border-zinc-200 dark:border-zinc-700 shadow-sm ${className}`}
        style={{ width: size, height: size }}
      >
        <svg
          width={Math.round(size * 0.72)}
          height={Math.round(size * 0.72)}
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M50 22V58M31 41L50 60L69 41M20.5 57V69A9 9 0 0 0 29.5 78H70.5A9 9 0 0 0 79.5 69V57"
            stroke="#0b0b0d"
            strokeWidth="10.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M50 22V58M31 41L50 60L69 41M20.5 57V69A9 9 0 0 0 29.5 78H70.5A9 9 0 0 0 79.5 69V57"
        stroke="currentColor"
        strokeWidth="10.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
