import { useId } from 'react'

/** Geometric T — navy into shop teal. Shared by landing lockup and auth chrome. */
export function TilsyMark({ className }: { className?: string }) {
  const gradId = `tilsy-mark-${useId().replace(/:/g, '')}`
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#1B3A6B" />
          <stop offset="0.55" stopColor="#2A6AE0" />
          <stop offset="1" stopColor="#13B8A6" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M10 10h44v12.5H38.5V54H25.5V22.5H10V10z"
      />
    </svg>
  )
}
