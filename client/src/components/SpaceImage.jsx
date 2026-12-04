/**
 * A space's picture: its first photo if the host added one, otherwise a small drawn scene of
 * that kind of space (driveway, basement, office…), so every card has an image. The sky and ground
 * run past the edges, so a wide picture shows the whole scene instead of cropping it.
 */
export default function SpaceImage({ spot, className = '' }) {
  const photo = spot.cover ?? spot.photos?.[0]
  if (photo) return <img src={photo} alt="" loading="lazy" className={`object-cover ${className}`} />
  const Scene = SCENES[spot.spaceType] ?? SCENES.plot
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="" className={className} preserveAspectRatio="xMidYMax meet">
      <Scene />
    </svg>
  )
}

const SKY = (
  <defs>
    <linearGradient id="si-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#cffafe" />
      <stop offset="1" stopColor="#ecfdf5" />
    </linearGradient>
    <linearGradient id="si-dark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#334155" />
      <stop offset="1" stopColor="#1e293b" />
    </linearGradient>
  </defs>
)

/** A small car seen from the side; `x`,`y` is its bottom-left. */
function Car({ x, y, color = '#0d9488', w = 44 }) {
  const s = w / 44
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M2 -6 Q2 -13 9 -14 L14 -21 Q16 -23 19 -23 L30 -23 Q33 -23 35 -20 L39 -14 Q43 -13 43 -8 L43 -6 Z" fill={color} />
      <path d="M16 -20 L19.5 -15 L27 -15 L27 -20 Z M29 -20 L29 -15 L36 -15 L33 -20 Z" fill="#e0f2fe" />
      <circle cx="11" cy="-5" r="4.5" fill="#1f2937" />
      <circle cx="11" cy="-5" r="1.8" fill="#cbd5e1" />
      <circle cx="34" cy="-5" r="4.5" fill="#1f2937" />
      <circle cx="34" cy="-5" r="1.8" fill="#cbd5e1" />
      <rect x="40" y="-12" width="3" height="2" rx="1" fill="#fde68a" />
    </g>
  )
}

/** The blue "P" parking sign. */
const Sign = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-0.8" y="0" width="1.6" height="22" fill="#64748b" />
    <rect x="-6" y="-11" width="12" height="12" rx="2.5" fill="#0f766e" stroke="#fff" strokeWidth="1.2" />
    <text x="0" y="-2" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
      P
    </text>
  </g>
)

const Tree = ({ x, y, r = 9 }) => (
  <g>
    <rect x={x - 1.2} y={y} width="2.4" height="10" fill="#92400e" />
    <circle cx={x} cy={y - 2} r={r} fill="#34d399" />
    <circle cx={x + r / 2} cy={y - r / 2} r={r * 0.6} fill="#10b981" />
  </g>
)

const SCENES = {
  driveway: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-sky)" />
      <circle cx="98" cy="20" r="8" fill="#fde68a" />
      <Tree x={14} y={70} />
      <path d="M38 52 L66 30 L94 52 Z" fill="#b45309" />
      <rect x="42" y="52" width="48" height="34" fill="#fef3c7" />
      <rect x="49" y="58" width="10" height="9" fill="#7dd3fc" />
      <rect x="72" y="62" width="11" height="24" rx="1" fill="#92400e" />
      <rect x="-300" y="86" width="720" height="34" fill="#a7f3d0" />
      <path d="M30 86 L80 86 L100 120 L10 120 Z" fill="#cbd5e1" />
      <path d="M55 92 L57 104 M58 110 L60 120" stroke="#fff" strokeWidth="2" strokeDasharray="4 4" />
      <Car x={30} y={113} color="#0d9488" w={48} />
    </>
  ),
  basement: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-dark)" />
      <rect x="-300" y="0" width="720" height="14" fill="#475569" />
      {[20, 60, 100].map((x) => (
        <g key={x}>
          <rect x={x - 9} y="14" width="18" height="2.5" fill="#fef9c3" opacity="0.9" />
          <path d={`M${x - 9} 16.5 L${x - 22} 70 L${x + 22} 70 L${x + 9} 16.5 Z`} fill="#fef9c3" opacity="0.07" />
        </g>
      ))}
      <rect x="8" y="14" width="10" height="80" fill="#64748b" />
      <rect x="8" y="60" width="10" height="5" fill="#facc15" />
      <rect x="102" y="14" width="10" height="80" fill="#64748b" />
      <rect x="102" y="60" width="10" height="5" fill="#facc15" />
      <rect x="-300" y="94" width="720" height="26" fill="#475569" />
      <path d="M30 94 L26 120 M90 94 L94 120" stroke="#f8fafc" strokeWidth="2" />
      <text x="60" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="#94a3b8" fontFamily="system-ui, sans-serif">
        B1
      </text>
      <Car x={36} y={108} color="#14b8a6" w={48} />
    </>
  ),
  society: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-sky)" />
      <rect x="26" y="14" width="40" height="74" fill="#0f766e" />
      <rect x="66" y="30" width="32" height="58" fill="#14b8a6" />
      {[0, 1, 2, 3, 4, 5].map((r) =>
        [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={31 + c * 12} y={20 + r * 11} width="7" height="6" fill="#a5f3fc" opacity={(r + c) % 3 ? 0.9 : 0.5} />),
      )}
      {[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`b${r}${c}`} x={71 + c * 13} y={36 + r * 12} width="8" height="6" fill="#ecfeff" />))}
      <Tree x={110} y={78} r={7} />
      <rect x="-300" y="88" width="720" height="32" fill="#e2e8f0" />
      {[8, 40, 72, 104].map((x) => (
        <rect key={x} x={x} y="92" width="2" height="22" fill="#fff" />
      ))}
      <Car x={14} y={112} color="#f97316" w={24} />
      <Car x={45} y={112} color="#0d9488" w={24} />
      <Sign x={92} y={96} />
    </>
  ),
  office: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-sky)" />
      <rect x="44" y="6" width="44" height="82" fill="#155e75" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((r) => (
        <rect key={r} x="48" y={10 + r * 7.6} width="36" height="4" fill="#67e8f9" opacity={r % 2 ? 0.55 : 0.85} />
      ))}
      <rect x="14" y="40" width="30" height="48" fill="#0e7490" />
      {[0, 1, 2, 3, 4].map((r) => (
        <rect key={r} x="18" y={45 + r * 8} width="22" height="4" fill="#a5f3fc" opacity="0.7" />
      ))}
      <rect x="-300" y="88" width="720" height="32" fill="#cbd5e1" />
      <rect x="96" y="80" width="6" height="16" rx="1" fill="#334155" />
      <g transform="rotate(-8 99 82)">
        <rect x="58" y="80" width="40" height="4" rx="2" fill="#ef4444" />
        <rect x="66" y="80" width="6" height="4" fill="#fff" />
        <rect x="80" y="80" width="6" height="4" fill="#fff" />
      </g>
      <Car x={16} y={114} color="#0d9488" w={46} />
    </>
  ),
  garage: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-sky)" />
      <path d="M14 44 L60 18 L106 44 Z" fill="#0f766e" />
      <rect x="20" y="44" width="80" height="50" fill="#f1f5f9" />
      <rect x="30" y="52" width="60" height="42" fill="#1f2937" />
      {[0, 1, 2, 3].map((r) => (
        <rect key={r} x="30" y={52 + r * 5} width="60" height="4.2" fill="#94a3b8" />
      ))}
      <rect x="-300" y="94" width="720" height="26" fill="#cbd5e1" />
      <Car x={38} y={94} color="#14b8a6" w={44} />
      <Tree x={110} y={84} r={6} />
    </>
  ),
  plot: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-sky)" />
      <Tree x={20} y={60} r={10} />
      <Tree x={100} y={58} r={8} />
      <rect x="-300" y="70" width="720" height="50" fill="#d6d3d1" />
      {[4, 22, 40, 58, 76, 94, 112].map((x) => (
        <rect key={x} x={x} y="62" width="2.5" height="14" fill="#78716c" />
      ))}
      <rect x="-300" y="65" width="720" height="2" fill="#78716c" />
      <Car x={8} y={100} color="#f97316" w={34} />
      <Car x={46} y={112} color="#0d9488" w={38} />
      <Sign x={102} y={86} />
    </>
  ),
  shop: () => (
    <>
      {SKY}
      <rect x="-300" width="720" height="120" fill="url(#si-sky)" />
      <rect x="10" y="24" width="100" height="64" fill="#fef3c7" />
      <rect x="10" y="24" width="100" height="12" fill="#0f766e" />
      <text x="60" y="33" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
        SHOP
      </text>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <path key={i} d={`M${10 + i * 10} 36 L${20 + i * 10} 36 L${15 + i * 10} 44 Z`} fill={i % 2 ? '#f97316' : '#fff'} />
      ))}
      <rect x="18" y="50" width="38" height="28" fill="#7dd3fc" />
      <rect x="66" y="50" width="20" height="38" fill="#92400e" />
      <rect x="-300" y="88" width="720" height="32" fill="#cbd5e1" />
      <Car x={34} y={114} color="#0d9488" w={48} />
    </>
  ),
}
