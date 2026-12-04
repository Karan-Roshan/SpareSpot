// Top-down sketch of a vehicle with the space it needs: "2 m width" above, "4.5 m length" alongside,
// and dashed arrows where doors open. All sizes share one scale, so a van really is longer than a hatchback.

const INK = '#124443' // brand-900
const GLASS = '#c9f5ec' // brand-100
const HEAD = '#6fe3bd' // accent-300
const TAIL = '#f4a7a0'
const PX = 46 // pixels per metre
const W = 320
const H = 430
const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }

// Where doors open, as fractions of the length from the front; `rear` adds arrows behind (van back doors).
const DOORS = { hatchback: [0.44], sedan: [0.4, 0.6], suv: [0.38, 0.58], van: [0.16], bike: [] }

function DoorArrow({ x, y, dir }) {
  return <path d={`M${x} ${y} Q${x + dir * 22} ${y} ${x + dir * 24} ${y - 20}`} fill="none" stroke="#14a093" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#door-arrow)" />
}

function Car({ x, y, w, h, kind }) {
  const r = Math.min(w * 0.3, 16)
  const X = (f) => x + w * f
  const Y = (f) => y + h * f
  const roofEnd = kind === 'suv' ? 0.84 : kind === 'sedan' ? 0.66 : 0.74
  const rear = kind === 'suv' ? [0.86, 0.93] : kind === 'sedan' ? [0.68, 0.76] : [0.77, 0.86]
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={r} fill="#fff" {...line} />
      {/* mirrors */}
      <ellipse cx={x - 3} cy={Y(0.28)} rx="4" ry="2.6" fill="#fff" {...line} strokeWidth={1.4} />
      <ellipse cx={x + w + 3} cy={Y(0.28)} rx="4" ry="2.6" fill="#fff" {...line} strokeWidth={1.4} />
      {/* lights */}
      <rect x={X(0.12)} y={y + 3} width={w * 0.2} height="4" rx="2" fill={HEAD} />
      <rect x={X(0.68)} y={y + 3} width={w * 0.2} height="4" rx="2" fill={HEAD} />
      <rect x={X(0.12)} y={y + h - 7} width={w * 0.18} height="4" rx="2" fill={TAIL} />
      <rect x={X(0.7)} y={y + h - 7} width={w * 0.18} height="4" rx="2" fill={TAIL} />
      {/* windscreen, roof, rear window */}
      <path d={`M${X(0.2)} ${Y(0.2)} H${X(0.8)} L${X(0.86)} ${Y(0.3)} H${X(0.14)} Z`} fill={GLASS} {...line} />
      <rect x={X(0.18)} y={Y(0.32)} width={w * 0.64} height={h * (roofEnd - 0.32)} rx="5" fill="#effcf9" {...line} />
      <path d={`M${X(0.18)} ${Y(rear[0])} H${X(0.82)} L${X(0.76)} ${Y(rear[1])} H${X(0.24)} Z`} fill={GLASS} {...line} />
      {kind === 'suv' && <path d={`M${X(0.24)} ${Y(0.34)} V${Y(0.82)} M${X(0.76)} ${Y(0.34)} V${Y(0.82)}`} fill="none" {...line} strokeWidth={1.2} />}
      {kind === 'sedan' && <path d={`M${X(0.2)} ${Y(0.82)} H${X(0.8)}`} fill="none" {...line} strokeWidth={1.2} />}
    </g>
  )
}

function Van({ x, y, w, h }) {
  const X = (f) => x + w * f
  const Y = (f) => y + h * f
  const ribs = [0.3, 0.45, 0.6, 0.75, 0.9]
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="10" fill="#fff" {...line} />
      <ellipse cx={x - 3} cy={Y(0.12)} rx="4" ry="2.6" fill="#fff" {...line} strokeWidth={1.4} />
      <ellipse cx={x + w + 3} cy={Y(0.12)} rx="4" ry="2.6" fill="#fff" {...line} strokeWidth={1.4} />
      <rect x={X(0.1)} y={y + 3} width={w * 0.2} height="4" rx="2" fill={HEAD} />
      <rect x={X(0.7)} y={y + 3} width={w * 0.2} height="4" rx="2" fill={HEAD} />
      <rect x={X(0.08)} y={y + h - 7} width={w * 0.16} height="4" rx="2" fill={TAIL} />
      <rect x={X(0.76)} y={y + h - 7} width={w * 0.16} height="4" rx="2" fill={TAIL} />
      <path d={`M${X(0.16)} ${Y(0.06)} H${X(0.84)} L${X(0.88)} ${Y(0.14)} H${X(0.12)} Z`} fill={GLASS} {...line} />
      <rect x={X(0.1)} y={Y(0.17)} width={w * 0.8} height={h * 0.79} rx="4" fill="#effcf9" {...line} />
      <path d={ribs.map((f) => `M${X(0.1)} ${Y(f)} H${X(0.9)}`).join(' ')} fill="none" {...line} strokeWidth={1.1} />
      <path d={`M${X(0.5)} ${y + h - 2} V${y + h - 12}`} fill="none" {...line} strokeWidth={1.2} />
    </g>
  )
}

function Bike({ x, y, w, h }) {
  const cx = x + w / 2
  const Y = (f) => y + h * f
  return (
    <g>
      {/* wheels seen from above */}
      <rect x={cx - 3.5} y={y} width="7" height={h * 0.26} rx="3.5" fill="#fff" {...line} />
      <rect x={cx - 4} y={Y(0.72)} width="8" height={h * 0.28} rx="4" fill="#fff" {...line} />
      {/* handlebar with grips and mirrors */}
      <path d={`M${x + 2} ${Y(0.24)} Q${cx} ${Y(0.18)} ${x + w - 2} ${Y(0.24)}`} fill="none" {...line} strokeWidth={2.4} />
      <circle cx={x + 2} cy={Y(0.24)} r="2.4" fill={INK} />
      <circle cx={x + w - 2} cy={Y(0.24)} r="2.4" fill={INK} />
      <circle cx={cx} cy={Y(0.15)} r="3" fill={HEAD} {...line} strokeWidth={1.2} />
      {/* tank, seat, tail light */}
      <ellipse cx={cx} cy={Y(0.4)} rx={w * 0.2} ry={h * 0.11} fill="#94eadb" {...line} />
      <rect x={cx - w * 0.13} y={Y(0.5)} width={w * 0.26} height={h * 0.22} rx="5" fill="#effcf9" {...line} />
      <rect x={cx - 3} y={Y(0.735)} width="6" height="3" rx="1.5" fill={TAIL} />
    </g>
  )
}

/** size: one of VEHICLE_SIZES (needs id and space: { width, length } in metres). */
export default function VehicleTopView({ size, className = '' }) {
  const { width, length } = size.space
  const w = width * PX * (size.id === 'bike' ? 0.8 : 0.82) // the vehicle itself; the label gives the space
  const h = length * PX * 0.94
  const x = (W - w) / 2
  const y = Math.max(40, (H - h) / 2 + 6)
  const doors = DOORS[size.id] ?? []
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={`${size.label}: about ${width} m wide and ${length} m long`}>
      <defs>
        <marker id="door-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1 L9 5 L1 9 Z" fill="#fff" stroke="#14a093" strokeWidth="1.4" strokeLinejoin="round" />
        </marker>
      </defs>
      <text x={W / 2} y={y - 16} textAnchor="middle" className="fill-ink text-[13px] font-semibold">
        {width} m width
      </text>
      <text x={x + w + 46} y={y + h / 2} textAnchor="middle" transform={`rotate(90 ${x + w + 46} ${y + h / 2})`} className="fill-ink text-[13px] font-semibold">
        {length} m length
      </text>
      {/* soft shadow along one side */}
      <rect x={x + w - 2} y={y + 6} width="6" height={h - 8} rx="3" fill="#d3f8ea" />
      {size.id === 'bike' ? <Bike x={x} y={y} w={w} h={h} /> : size.id === 'van' ? <Van x={x} y={y} w={w} h={h} /> : <Car x={x} y={y} w={w} h={h} kind={size.id} />}
      {doors.map((f) => (
        <g key={f}>
          <DoorArrow x={x - 6} y={y + h * f + 14} dir={-1} />
          <DoorArrow x={x + w + 6} y={y + h * f + 14} dir={1} />
        </g>
      ))}
      {size.id === 'van' && (
        <g>
          <path d={`M${W / 2 - 6} ${y + h + 6} Q${W / 2 - 8} ${y + h + 24} ${W / 2 - 26} ${y + h + 28}`} fill="none" stroke="#14a093" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#door-arrow)" />
          <path d={`M${W / 2 + 6} ${y + h + 6} Q${W / 2 + 8} ${y + h + 24} ${W / 2 + 26} ${y + h + 28}`} fill="none" stroke="#14a093" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#door-arrow)" />
        </g>
      )}
    </svg>
  )
}
