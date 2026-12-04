/** Apartment building, a parking bay with a parked car and a "P" sign, in the brand teal palette. */
export default function ParkingIllustration({ className = '' }) {
  return (
    <svg viewBox="0 0 420 380" className={className} role="img" aria-label="A car parked in a marked bay outside an apartment building">
      <defs>
        <linearGradient id="pi-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9f5ec" />
          <stop offset="1" stopColor="#effcf9" />
        </linearGradient>
        <linearGradient id="pi-bldg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14a093" />
          <stop offset="1" stopColor="#0f6762" />
        </linearGradient>
        <linearGradient id="pi-bldg2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#58d6c4" />
          <stop offset="1" stopColor="#2bbbab" />
        </linearGradient>
        <linearGradient id="pi-car" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d3f8ea" />
        </linearGradient>
        <linearGradient id="pi-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d1e3e0" />
          <stop offset="1" stopColor="#b0cac6" />
        </linearGradient>
      </defs>

      {/* sky disc */}
      <circle cx="210" cy="175" r="165" fill="url(#pi-sky)" />
      <circle cx="318" cy="78" r="22" fill="#6fe3bd" opacity="0.55" />

      {/* back building */}
      <rect x="215" y="70" width="95" height="200" rx="6" fill="url(#pi-bldg2)" />
      {[0, 1, 2, 3, 4, 5].map((r) =>
        [0, 1, 2].map((c) => (
          <rect key={`b${r}${c}`} x={228 + c * 26} y={86 + r * 28} width="16" height="16" rx="3" fill="#effcf9" opacity={(r + c) % 3 ? 0.9 : 0.45} />
        )),
      )}

      {/* front building */}
      <rect x="95" y="40" width="125" height="230" rx="8" fill="url(#pi-bldg)" />
      <rect x="95" y="40" width="125" height="14" rx="7" fill="#115250" />
      {[0, 1, 2, 3, 4, 5, 6].map((r) =>
        [0, 1, 2, 3].map((c) => (
          <rect key={`f${r}${c}`} x={109 + c * 26} y={66 + r * 26} width="16" height="16" rx="3" fill="#c9f5ec" opacity={(r * 2 + c) % 5 ? 0.95 : 0.35} />
        )),
      )}
      {/* entrance */}
      <rect x="140" y="236" width="34" height="34" rx="4" fill="#042928" opacity="0.85" />

      {/* trees */}
      <rect x="66" y="230" width="6" height="40" rx="3" fill="#115250" />
      <circle cx="69" cy="220" r="22" fill="#3ecfa3" />
      <circle cx="58" cy="230" r="14" fill="#1fb488" />
      <rect x="340" y="236" width="6" height="34" rx="3" fill="#115250" />
      <circle cx="343" cy="226" r="18" fill="#3ecfa3" />

      {/* ground + parking bay */}
      <rect x="30" y="268" width="360" height="70" rx="14" fill="url(#pi-ground)" />
      <rect x="140" y="278" width="150" height="50" rx="4" fill="#e5f0ee" />
      <rect x="140" y="278" width="5" height="50" fill="#ffffff" />
      <rect x="285" y="278" width="5" height="50" fill="#ffffff" />
      <rect x="140" y="323" width="150" height="5" fill="#ffffff" />

      {/* P sign */}
      <rect x="318" y="196" width="5" height="90" rx="2.5" fill="#304644" />
      <rect x="300" y="166" width="42" height="42" rx="10" fill="#0d8079" stroke="#ffffff" strokeWidth="3" />
      <path d="M314 198v-22h8a6 6 0 0 1 0 12h-8" fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* car */}
      <g transform="translate(150 252)">
        <ellipse cx="65" cy="62" rx="64" ry="7" fill="#042928" opacity="0.18" />
        <path d="M8 46c0-11 4-17 14-19l18-18c4-4 9-6 15-6h28c7 0 12 2 16 7l14 17c12 2 17 8 17 19v7H8v-7Z" fill="url(#pi-car)" stroke="#0f6762" strokeWidth="3" strokeLinejoin="round" />
        <path d="M44 13h18v15H30l14-15Zm24 0h14c4 0 7 1 9 4l9 11H68V13Z" fill="#94eadb" stroke="#0f6762" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="112" y="38" width="12" height="6" rx="3" fill="#6fe3bd" />
        <rect x="8" y="38" width="10" height="6" rx="3" fill="#ffa58d" opacity="0.9" />
        <circle cx="36" cy="53" r="12" fill="#263937" />
        <circle cx="36" cy="53" r="5" fill="#d1e3e0" />
        <circle cx="98" cy="53" r="12" fill="#263937" />
        <circle cx="98" cy="53" r="5" fill="#d1e3e0" />
      </g>

      {/* sparkles */}
      <path d="M60 110l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Z" fill="#ffffff" opacity="0.9" />
      <path d="M362 140l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6Z" fill="#ffffff" opacity="0.8" />
    </svg>
  )
}
