import { useId } from 'react'
import { Link } from 'react-router-dom'

// The SpareSpot mark: a map pin with a parking "P" cut out, landing on its spot.
// Same artwork as public/brand/sparespot-mark.svg.
export function LogoMark({ className = 'size-9' }) {
  const gradient = useId()
  return (
    <svg viewBox="0 0 64 64" className={`${className} shrink-0 drop-shadow-md`} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2bbbab" />
          <stop offset="0.55" stopColor="#0d8079" />
          <stop offset="1" stopColor="#115250" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradient})`} />
      <ellipse cx="32" cy="53.5" rx="8" ry="2.2" fill="#c9f5ec" opacity="0.55" />
      <path
        fill="#fff"
        fillRule="evenodd"
        d="M32 9C22.6 9 15.5 16.1 15.5 25.3 15.5 36.6 28.4 48.4 31 50.7a1.5 1.5 0 0 0 2 0C35.6 48.4 48.5 36.6 48.5 25.3 48.5 16.1 41.4 9 32 9ZM27 16.5h7.2a7 7 0 0 1 0 14H31.5V36h-4.5ZM31.5 20.7v5.6h2.6a2.8 2.8 0 0 0 0-5.6Z"
      />
    </svg>
  )
}

/** `markClassName` lets a page hide or resize the icon (e.g. name only in the phone top bar). */
export default function Logo({ light = false, markClassName = 'size-9' }) {
  return (
    <Link to="/" aria-label="SpareSpot home" className="flex items-center gap-2.5 font-extrabold tracking-tight">
      <LogoMark className={markClassName} />
      <span className={`text-lg ${light ? 'text-white' : 'text-ink'}`}>
        Spare<span className={light ? 'text-brand-200' : 'text-brand-600'}>Spot</span>
      </span>
    </Link>
  )
}
