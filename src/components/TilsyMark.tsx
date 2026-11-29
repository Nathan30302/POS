/** Premium T monogram with a receipt-like forward cut. */
export function TilsyMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden
      focusable="false"
    >
      <path
        fill="#0B1830"
        d="M12 15c0-2.761 2.239-5 5-5h30c2.761 0 5 2.239 5 5v4c0 2.761-2.239 5-5 5H36v25c0 3.866-3.134 7-7 7h-1c-3.866 0-7-3.134-7-7V24H17c-2.761 0-5-2.239-5-5v-4z"
      />
      <path
        fill="#2A8C82"
        d="M36 37h10c3.866 0 7 3.134 7 7v2L40 59H36V37z"
      />
    </svg>
  )
}
