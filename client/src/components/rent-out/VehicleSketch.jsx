// Small line sketches of each vehicle size, side view facing right, for the vehicle size question.
// Drawn on a 120 × 56 canvas with a soft ground shadow, so they line up when shown in a list.

const INK = '#124443' // brand-900
const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }
const GLASS = '#effcf9' // brand-50

function Wheel({ x, r = 7 }) {
  return (
    <g {...line}>
      <circle cx={x} cy={44} r={r} fill="#fff" />
      <circle cx={x} cy={44} r={r * 0.4} fill="#c9f5ec" />
    </g>
  )
}

const SKETCHES = {
  // Motorbike
  bike: (
    <>
      <path d="M40 44 L52 31 H70 L80 44" fill="none" {...line} />
      <path d="M50 30 Q55 21 66 23 L71 31 H50 Z" fill="#94eadb" {...line} />
      <path d="M42 29 H56" fill="none" {...line} strokeWidth={3} />
      <path d="M71 31 L77 19 L84 17" fill="none" {...line} />
      <circle cx="82" cy="25" r="2.2" fill="#fff" {...line} />
      <Wheel x={40} r={8} />
      <Wheel x={80} r={8} />
    </>
  ),
  // Small hatchback
  hatchback: (
    <>
      <path d="M26 44 L24 36 Q24 30 30 28 L40 18 Q42 16 46 16 H68 Q72 16 75 19 L83 27 L92 29 Q96 30 96 35 V42 Q96 44 94 44 Z" fill="#c9f5ec" {...line} />
      <path d="M83 27 L92 29 Q96 30 96 35 V38 H84 Z" fill="#a8f0d6" stroke="none" />
      <path d="M42 27 L47 19 H58 V27 Z" fill={GLASS} {...line} />
      <path d="M61 19 H68 Q70 19 72 21 L77 27 H61 Z" fill={GLASS} {...line} />
      <path d="M59.5 28 V41 M64 31 H68" fill="none" {...line} />
      <rect x="90" y="31" width="4" height="3" rx="1" fill="#fff" {...line} strokeWidth={1.2} />
      <Wheel x={38} />
      <Wheel x={82} />
    </>
  ),
  // Medium sedan
  sedan: (
    <>
      <path d="M20 44 L19 35 Q19 31 24 30 L36 29 L46 19 Q48 17 52 17 H70 Q74 17 77 20 L85 29 L98 31 Q102 32 102 37 V42 Q102 44 100 44 Z" fill="#d3f8ea" {...line} />
      <path d="M85 29 L98 31 Q102 32 102 37 V38 H86 Z" fill="#94eadb" stroke="none" />
      <path d="M48 28 L53 20 H63 V28 Z" fill={GLASS} {...line} />
      <path d="M66 20 H71 Q73 20 75 22 L80 28 H66 Z" fill={GLASS} {...line} />
      <path d="M64.5 29 V41 M69 32 H73 M49 32 H53" fill="none" {...line} />
      <rect x="96" y="33" width="4" height="3" rx="1" fill="#fff" {...line} strokeWidth={1.2} />
      <Wheel x={34} />
      <Wheel x={88} />
    </>
  ),
  // Large SUV / MUV
  suv: (
    <>
      <path d="M32 8 H78" fill="none" {...line} />
      <path d="M18 44 L17 26 Q17 22 21 21 L28 12 Q30 10 34 10 H80 Q84 10 86 13 L92 22 L101 24 Q104 25 104 30 V42 Q104 44 102 44 Z" fill="#c9f5ec" {...line} />
      <path d="M24 21 L30 13 H44 V21 Z" fill={GLASS} {...line} />
      <path d="M47 13 H64 V21 H47 Z" fill={GLASS} {...line} />
      <path d="M67 13 H80 Q83 13 84 15 L89 21 H67 Z" fill={GLASS} {...line} />
      <path d="M45.5 22 V40 M65.5 22 V40 M56 26 H60 M76 26 H80 M18 34 H104" fill="none" {...line} />
      <rect x="98" y="27" width="4.5" height="3.5" rx="1" fill="#fff" {...line} strokeWidth={1.2} />
      <Wheel x={32} r={8} />
      <Wheel x={88} r={8} />
    </>
  ),
  // Van / minibus
  van: (
    <>
      <path d="M14 44 V12 Q14 8 18 8 H84 Q88 8 90 11 L98 23 L105 25 Q108 26 108 31 V42 Q108 44 106 44 Z" fill="#fff" {...line} />
      <path d="M78 9 H84 Q88 9 90 11 L98 23 L105 25 Q107 26 107 31 V43 H78 Z" fill="#a8f0d6" stroke="none" />
      <path d="M14 44 V12 Q14 8 18 8 H84 Q88 8 90 11 L98 23 L105 25 Q108 26 108 31 V42 Q108 44 106 44 Z" fill="none" {...line} />
      <path d="M80 11 H87 Q88 11 89 13 L95 23 H80 Z" fill={GLASS} {...line} />
      <path d="M58 11 H76 V23 H58 Z M20 11 H36 V23 H20 Z" fill={GLASS} {...line} />
      <path d="M78 10 V42 M56 10 V42 M82 27 H86 M60 27 H64" fill="none" {...line} />
      <rect x="102" y="28" width="4.5" height="3.5" rx="1" fill="#fff" {...line} strokeWidth={1.2} />
      <Wheel x={30} r={8} />
      <Wheel x={90} r={8} />
    </>
  ),
}

/** Sketch of a vehicle size: 'bike' | 'hatchback' | 'sedan' | 'suv' | 'van'. */
export default function VehicleSketch({ size, className = 'h-12 w-28' }) {
  const art = SKETCHES[size]
  if (!art) return null
  return (
    <svg viewBox="0 0 120 56" className={className} aria-hidden="true">
      <ellipse cx="60" cy="52" rx="50" ry="2.6" fill="#c9f5ec" />
      {art}
    </svg>
  )
}
