import { useId } from 'react'

interface BrandLogoProps {
  size?: number
  variant?: 'gradient' | 'light'
  className?: string
}

/**
 * Custom geometric Grow Tech mark combining an upward-growth arrow
 * with a precision faceted "G" cradle.
 */
export function BrandLogo({
  size = 34,
  variant = 'gradient',
  className = '',
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '')
  const bgId = `gt-bg-${uid}`
  const arrowId = `gt-arrow-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id={arrowId} x1="15" y1="20" x2="27" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>

      <rect
        width="36"
        height="36"
        rx="10"
        fill={variant === 'gradient' ? `url(#${bgId})` : '#FFFFFF'}
      />

      {/* Lower faceted cradle */}
      <path
        d="M9.5 19.4L15.8 13.1L18.5 15.8L14.4 19.9L18 23.5L23.6 17.9L26.2 20.5L19.7 27C18.7 28 17.1 28 16.1 27L9.5 20.4C9.2 20.1 9.2 19.7 9.5 19.4Z"
        fill={variant === 'gradient' ? '#E0E7FF' : '#818CF8'}
        fillOpacity={variant === 'gradient' ? 0.9 : 0.45}
      />

      {/* Upper-right upward growth arrow */}
      <path
        d="M18.6 9.8H26.5V17.7L23.5 14.7L18.2 20L15.6 17.4L20.9 12.1L18.6 9.8Z"
        fill={variant === 'gradient' ? '#FFFFFF' : `url(#${arrowId})`}
      />
    </svg>
  )
}
