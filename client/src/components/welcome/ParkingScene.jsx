import { useEffect, useState } from 'react'
import { box, faces, facesViewer, iso, place, prism, pts, shade, shadow } from './iso.js'

/*
 * The welcome scene: a small 3D parking lot in daylight. Four bays, a car and a motorbike already parked, a house and
 * trees. One car drives along the road at a steady speed, turns smoothly into the empty bay and stops,
 * brake lights glowing; then it shows as booked.
 *
 * It's drawn as three stacked SVG layers (ground and things behind the moving car / the moving car / things
 * in front of it), so only the car is redrawn while it moves.
 */
// Tall enough to fill a whole page; the parking lot sits in the middle and the rest is ground.
const VIEWBOX = '-600 -250 1360 900'
// On tall phone screens, fit the road, lot, car and house across the width instead of cropping the sides.
const VIEWBOX_PORTRAIT = '-330 -60 780 620'
const PORTRAIT = '(max-aspect-ratio: 4/5)'

/** True while the screen is portrait (a phone held upright), so the scene zooms out to show everything. */
function usePortrait() {
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(PORTRAIT).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(PORTRAIT)
    if (!mq) return
    const update = () => setPortrait(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return portrait
}
const ROAD = [7, 9] // y range of the road
const LANE = 8
const LOT = { x: [2.6, 11.4], y: [2, 7] }
const BAY_LINES = [3, 5, 7, 9, 11]
const BAY_Y = 4.5 // a parked car's centre
const TARGET_X = 6 // the empty bay the car takes

// The drive: straight along the road, a quarter turn of radius R, then into the bay. Constant speed.
const SPEED = 8 // world units per second
const BEGIN = 0.5 // seconds before the car sets off
const START_X = -26 // off screen, even on wide displays
const R = 1.2 // turning radius into a bay

/** A drive along the road from off screen, a quarter turn of radius R, then straight into the bay at (bayX, parkY). */
function route(bayX, parkY) {
  const turnX = bayX - R
  const l1 = turnX - START_X
  const l2 = (Math.PI * R) / 2
  const total = l1 + l2 + (LANE - R - parkY)
  const poseAt = (s) => {
    if (s <= l1) return { x: START_X + s, y: LANE, h: 0 }
    if (s <= l1 + l2) {
      const a = (s - l1) / R
      const phi = Math.PI / 2 - a
      return { x: turnX + R * Math.cos(phi), y: LANE - R + R * Math.sin(phi), h: (-a * 180) / Math.PI }
    }
    return { x: bayX, y: LANE - R - (s - l1 - l2), h: -90 }
  }
  return { total, poseAt }
}

const CAR_ROUTE = route(TARGET_X, BAY_Y)
/** When the car has parked, in seconds from the page opening. */
export const PARKED_AT = BEGIN + CAR_ROUTE.total / SPEED

/** Distance travelled along a route, updated every frame: -1 before it starts, `total` once parked. */
function useDrive(begin, total, still) {
  const [s, setS] = useState(still ? total : -1)
  useEffect(() => {
    if (still) return
    let raf
    const start = performance.now()
    const tick = (now) => {
      const t = (now - start) / 1000 - begin
      const d = Math.min(total, t * SPEED)
      setS(t < 0 ? -1 : d)
      if (d < total) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [begin, total, still])
  return s
}

// ——— Car ———

const TYRE = '#1d2124'
const GLASS = '#26363e'
const TRIM = '#2b3135'

/** A wheel on side `side` (+1 left, -1 right) at local x `cx`; `spin` turns the rim (radians). */
function wheel(cx, side, spin) {
  const r = 0.21
  const ring = (rad, y, a0 = 0, n = 16) =>
    Array.from({ length: n }, (_, k) => [cx + rad * Math.cos(a0 + (k / n) * 2 * Math.PI), y, r + rad * Math.sin(a0 + (k / n) * 2 * Math.PI)])
  const yIn = side * 0.34
  const yOut = side * 0.49
  const outer = ring(r, yOut)
  const yd = yOut + side * 0.004
  const spokes = Array.from({ length: 5 }, (_, k) => {
    const a = spin + (k / 5) * 2 * Math.PI
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const p = (d, w) => [cx + d * c - w * s, yd + side * 0.001, r + d * s + w * c]
    return { p: [p(0.03, -0.018), p(0.125, -0.018), p(0.125, 0.018), p(0.03, 0.018)], c: '#8e979c' }
  })
  const v = [...ring(r, yIn), ...outer]
  return {
    v,
    f: [
      {
        i: outer.map((_, k) => 16 + k),
        c: TYRE,
        decals: [
          { p: ring(0.14, yd), c: '#b9c1c5' },
          { p: ring(0.115, yd + side * 0.0005), c: '#4b5358' },
          ...spokes,
          { p: ring(0.04, yd + side * 0.002, 0, 8), c: '#c9d0d3' },
        ],
      },
      ...Array.from({ length: 16 }, (_, k) => ({ i: [k, (k + 1) % 16, 16 + ((k + 1) % 16), 16 + k], c: TYRE })),
    ],
  }
}

/**
 * A small hatchback at `pose` ({ x, y, h }), facing +x before turning. `lights`: 'moving' (headlights on),
 * 'brake' (bright tail lights) or 'off'.
 */
function Car({ color, pose, spin = 0, lights = 'off', id }) {
  const head = lights === 'off' ? '#dfe6e8' : '#fffbe8'
  const tail = lights === 'brake' ? '#ff2d2d' : lights === 'moving' ? '#d61f26' : '#9b1b20'
  const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t)
  // Lower body: profile in x–z, from the rear bottom round to the boot lid.
  const P = [
    [-1.0, 0.16],
    [1.0, 0.16],
    [1.05, 0.32],
    [0.98, 0.5],
    [-0.98, 0.52],
    [-1.05, 0.34],
  ]
  const W = 0.47
  const on = (a, b, t0, t1, y0, y1, out = 0.006) => {
    const A = lerp(a, b, t0)
    const B = lerp(a, b, t1)
    const dx = a[0] > 0 ? out : -out
    return [
      [A[0] + dx, y0, A[1]],
      [A[0] + dx, y1, A[1]],
      [B[0] + dx, y1, B[1]],
      [B[0] + dx, y0, B[1]],
    ]
  }
  const pair = (fn) => [-1, 1].map((s) => fn(s))
  const sideDecals = (s) => {
    const y = s * (W + 0.004)
    const q = (x0, x1, z0, z1, c) => ({
      p: [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ],
      c,
    })
    return [
      q(-0.98, 0.98, 0.16, 0.24, TRIM), // sill
      q(0.02, 0.035, 0.22, 0.5, shade(color, 0.7)), // door shut lines
      q(-0.5, -0.485, 0.22, 0.5, shade(color, 0.7)),
      q(-0.16, -0.06, 0.41, 0.435, '#d4d9db'), // handle
      q(0.36, 0.46, 0.41, 0.435, '#d4d9db'),
    ]
  }
  const body = prism(
    P,
    W,
    [
      TRIM,
      { c: TRIM, decals: [{ p: on(P[1], P[2], 0.2, 0.85, -0.22, 0.22), c: '#14181b' }] }, // front bumper + grille
      { c: color, decals: pair((s) => ({ p: on(P[2], P[3], 0.3, 0.85, s * 0.2, s * 0.41), c: head, glow: lights !== 'off' })) }, // headlights
      color,
      { c: color, decals: pair((s) => ({ p: on(P[4], P[5], 0.12, 0.55, s * 0.22, s * 0.43), c: tail, glow: lights !== 'off' })) }, // tail lights
      { c: TRIM, decals: [{ p: on(P[5], P[0], 0.15, 0.7, -0.15, 0.15), c: '#f2f2ec' }] }, // rear bumper + plate
    ],
    color,
    { left: sideDecals(1), right: sideDecals(-1) },
  )
  // Cabin: sloped windscreen and rear window, glass all round with body-coloured pillars.
  const [zb, zt, wb, wt] = [0.52, 0.86, 0.43, 0.35]
  const pillar = (s, x0, x1) => ({
    p: [
      [x0, s * (wb + 0.004), zb],
      [x1, s * (wb + 0.004), zb],
      [x1, s * (wt + 0.004), zt],
      [x0, s * (wt + 0.004), zt],
    ],
    c: shade(color, 0.95),
  })
  const cabin = {
    v: [
      [-0.64, -wb, zb],
      [0.42, -wb, zb],
      [0.42, wb, zb],
      [-0.64, wb, zb],
      [-0.5, -wt, zt],
      [0.04, -wt, zt],
      [0.04, wt, zt],
      [-0.5, wt, zt],
    ],
    f: [
      { i: [4, 5, 6, 7], c: shade(color, 1.04) },
      {
        i: [1, 2, 6, 5],
        c: GLASS,
        decals: [
          {
            p: [
              [0.36, -0.3, 0.57],
              [0.3, -0.1, 0.57],
              [0.1, -0.02, 0.82],
              [0.12, -0.2, 0.82],
            ],
            c: '#5d7884',
          },
        ],
      },
      { i: [0, 3, 7, 4], c: GLASS },
      { i: [3, 2, 6, 7], c: GLASS, decals: [pillar(1, -0.2, -0.12)] },
      { i: [0, 1, 5, 4], c: GLASS, decals: [pillar(-1, -0.2, -0.12)] },
    ],
  }
  const mirror = (s) => box([0.34, s > 0 ? 0.45 : -0.56, 0.5], [0.44, s > 0 ? 0.56 : -0.45, 0.6], color)
  const wheels = [0.62, -0.62].flatMap((x) => [1, -1].map((s) => ({ s, solid: wheel(x, s, spin) })))
  const near = (s) => facesViewer([0, s], pose)

  const draw = [
    ...wheels.filter((w) => !near(w.s)).map((w, k) => faces(w.solid, pose, `wf${k}`)),
    ...[1, -1].filter((s) => !near(s)).map((s) => faces(mirror(s), pose, `mf${s}`)),
    faces(body, pose, 'b'),
    ...wheels.filter((w) => near(w.s)).map((w, k) => faces(w.solid, pose, `wn${k}`)),
    faces(cabin, pose, 'c'),
    ...[1, -1].filter((s) => near(s)).map((s) => faces(mirror(s), pose, `mn${s}`)),
  ].flat()
  const outline = [
    [-1.05, -0.52],
    [1.08, -0.52],
    [1.08, 0.52],
    [-1.05, 0.52],
  ].map(([x, y]) => place([x, y, 0], pose))

  return (
    <g>
      <polygon points={shadow(outline, 0.55)} fill="#0d1f14" opacity="0.34" filter="url(#wlSoft)" />
      <polygon points={pts(outline.map(([x, y]) => [x, y, 0]))} fill="#0d1f14" opacity="0.35" filter="url(#wlSoft)" />
      {draw.map((f) => (
        <polygon
          key={`${id}${f.key}`}
          points={f.points}
          fill={f.fill}
          stroke={f.fill}
          strokeWidth="0.5"
          strokeLinejoin="round"
          filter={f.glow ? 'url(#wlGlowLight)' : undefined}
        />
      ))}
    </g>
  )
}

function DrivingCar({ still }) {
  const { total, poseAt } = CAR_ROUTE
  const s = useDrive(BEGIN, total, still)
  if (s < 0) return null
  const lights = s >= total ? 'off' : total - s < 1.6 ? 'brake' : 'moving'
  return <Car id="drive" color="#16a394" pose={poseAt(s)} spin={-s / 0.21} lights={lights} />
}

// ——— Motorbike ———

/** A motorbike wheel at local x `cx`: a thin tyre with a spoked rim, `spin` radians round. */
function bikeWheel(cx, spin) {
  const r = 0.2
  const n = 16
  const ring = (rad, y, k0 = n) =>
    Array.from({ length: k0 }, (_, k) => [cx + rad * Math.cos((k / k0) * 2 * Math.PI), y, r + rad * Math.sin((k / k0) * 2 * Math.PI)])
  const rim = (y) => {
    const spokes = Array.from({ length: 4 }, (_, k) => {
      const a = spin + (k / 4) * Math.PI
      const [c, sn] = [Math.cos(a), Math.sin(a)]
      const q = (d, w) => [cx + d * c - w * sn, y, r + d * sn + w * c]
      return { p: [q(-0.13, -0.012), q(0.13, -0.012), q(0.13, 0.012), q(-0.13, 0.012)], c: '#9aa3a8' }
    })
    return [{ p: ring(0.15, y), c: '#aab3b7' }, { p: ring(0.13, y), c: '#2a3034' }, ...spokes, { p: ring(0.035, y, 8), c: '#c9d0d3' }]
  }
  const a = ring(r, -0.045)
  const b = ring(r, 0.045)
  return {
    v: [...a, ...b],
    f: [
      { i: a.map((_, k) => k), c: TYRE, decals: rim(-0.047) },
      { i: b.map((_, k) => n + k), c: TYRE, decals: rim(0.047) },
      ...a.map((_, k) => ({ i: [k, (k + 1) % n, n + ((k + 1) % n), n + k], c: TYRE })),
    ],
  }
}

/** A motorbike facing +x (h turns it); `riderGone` draws it parked with nobody on it. */
function Bike({ pose, spin = 0, lights = 'off', riderGone = false }) {
  const body = '#c2410c'
  const parts = [
    { solid: bikeWheel(0.48, spin), at: [0.48, 0, 0.2] },
    { solid: bikeWheel(-0.48, spin), at: [-0.48, 0, 0.2] },
    { solid: box([-0.36, -0.07, 0.24], [0.3, 0.07, 0.4], '#30363a'), at: [0, 0, 0.32] }, // engine and frame
    { solid: box([0.28, -0.03, 0.2], [0.36, 0.03, 0.68], '#9aa3a8'), at: [0.32, 0, 0.44] }, // fork
    { solid: box([0.0, -0.12, 0.4], [0.3, 0.12, 0.55], body), at: [0.15, 0, 0.48] }, // tank
    { solid: box([-0.46, -0.1, 0.4], [0.02, 0.1, 0.5], '#1c2023'), at: [-0.22, 0, 0.45] }, // seat
    {
      solid: box([-0.5, -0.11, 0.36], [-0.36, 0.11, 0.44], body, {
        back: [
          {
            p: [
              [-0.505, -0.06, 0.38],
              [-0.505, 0.06, 0.38],
              [-0.505, 0.06, 0.42],
              [-0.505, -0.06, 0.42],
            ],
            c: lights === 'brake' ? '#ff2d2d' : '#b91c1c',
            glow: lights !== 'off',
          },
        ],
      }),
      at: [-0.43, 0, 0.4],
    }, // tail + light
    { solid: box([0.34, -0.3, 0.66], [0.4, 0.3, 0.7], '#2b3135'), at: [0.37, 0, 0.68] }, // handlebar
    {
      solid: box([0.36, -0.07, 0.5], [0.44, 0.07, 0.62], '#2b3135', {
        front: [
          {
            p: [
              [0.445, -0.05, 0.52],
              [0.445, 0.05, 0.52],
              [0.445, 0.05, 0.6],
              [0.445, -0.05, 0.6],
            ],
            c: lights === 'off' ? '#dfe6e8' : '#fffbe8',
            glow: lights !== 'off',
          },
        ],
      }),
      at: [0.4, 0, 0.56],
    }, // headlight
  ]
  const rider = [
    { solid: box([-0.18, -0.17, 0.46], [0.14, 0.17, 0.62], '#2f3a4a'), at: [-0.02, 0, 0.54] }, // legs
    { solid: box([-0.24, -0.17, 0.62], [0.02, 0.17, 0.98], '#1f6f8b'), at: [-0.11, 0, 0.8] }, // jacket
    { solid: box([-0.02, -0.22, 0.8], [0.36, -0.13, 0.87], '#1f6f8b'), at: [0.17, -0.18, 0.84] }, // arms
    { solid: box([-0.02, 0.13, 0.8], [0.36, 0.22, 0.87], '#1f6f8b'), at: [0.17, 0.18, 0.84] },
  ]
  const depth = ([x, y, z]) => {
    const [wx, wy] = place([x, y, z], pose)
    return wx + wy + z
  }
  const draw = [...parts, ...(riderGone ? [] : rider)].sort((a, b) => depth(a.at) - depth(b.at)).flatMap((p, k) => faces(p.solid, pose, `bk${k}`))
  const [hx, hy] = iso(...place([-0.08, 0, 0], pose))
  const outline = [
    [-0.62, -0.28],
    [0.62, -0.28],
    [0.62, 0.28],
    [-0.62, 0.28],
  ].map(([x, y]) => place([x, y, 0], pose))
  return (
    <g>
      <polygon points={shadow(outline, riderGone ? 0.7 : 1.1)} fill="#0d1f14" opacity="0.3" filter="url(#wlSoft)" />
      {draw.map((f) => (
        <polygon
          key={f.key}
          points={f.points}
          fill={f.fill}
          stroke={f.fill}
          strokeWidth="0.5"
          strokeLinejoin="round"
          filter={f.glow ? 'url(#wlGlowLight)' : undefined}
        />
      ))}
      {!riderGone && (
        <g>
          <circle cx={hx} cy={hy - 1.1 * 34} r={0.15 * 34} fill="url(#wlHelmet)" />
          <circle cx={hx + 2} cy={hy - 1.1 * 34 + 1} r={0.09 * 34} fill="#1d2a33" opacity="0.55" />
        </g>
      )}
    </g>
  )
}

// ——— House, trees, ground ———

function House() {
  const [x0, x1, y0, y1, h, ridge] = [12.6, 16, 1.6, 5, 1.55, 2.55]
  const ym = (y0 + y1) / 2
  const fy = y1 + 0.006
  const win = (xa, xb, za, zb) => [
    {
      p: [
        [xa, fy, za],
        [xb, fy, za],
        [xb, fy, zb],
        [xa, fy, zb],
      ],
      c: '#fbf8f0',
    },
    {
      p: [
        [xa + 0.06, fy, za + 0.06],
        [xb - 0.06, fy, za + 0.06],
        [xb - 0.06, fy, zb - 0.06],
        [xa + 0.06, fy, zb - 0.06],
      ],
      c: '#86b4cf',
    },
    {
      p: [
        [xa + 0.06, fy, (za + zb) / 2 + 0.1],
        [xb - 0.2, fy, zb - 0.06],
        [xb - 0.06, fy, zb - 0.06],
        [xa + 0.06, fy, (za + zb) / 2 + 0.25],
      ],
      c: '#b5d4e6',
    },
    {
      p: [
        [(xa + xb) / 2 - 0.02, fy, za],
        [(xa + xb) / 2 + 0.02, fy, za],
        [(xa + xb) / 2 + 0.02, fy, zb],
        [(xa + xb) / 2 - 0.02, fy, zb],
      ],
      c: '#fbf8f0',
    },
    {
      p: [
        [xa - 0.05, fy + 0.01, za - 0.06],
        [xb + 0.05, fy + 0.01, za - 0.06],
        [xb + 0.05, fy + 0.01, za],
        [xa - 0.05, fy + 0.01, za],
      ],
      c: '#d9d2c3',
    },
  ]
  const ex = x1 + 0.006
  const endWin = (ya, yb, za, zb) => [
    {
      p: [
        [ex, ya, za],
        [ex, yb, za],
        [ex, yb, zb],
        [ex, ya, zb],
      ],
      c: '#fbf8f0',
    },
    {
      p: [
        [ex, ya + 0.06, za + 0.06],
        [ex, yb - 0.06, za + 0.06],
        [ex, yb - 0.06, zb - 0.06],
        [ex, ya + 0.06, zb - 0.06],
      ],
      c: '#86b4cf',
    },
  ]
  const door = [
    {
      p: [
        [13.95, fy, 0.14],
        [14.65, fy, 0.14],
        [14.65, fy, 1.22],
        [13.95, fy, 1.22],
      ],
      c: '#f4efe4',
    },
    {
      p: [
        [14.02, fy, 0.14],
        [14.58, fy, 0.14],
        [14.58, fy, 1.15],
        [14.02, fy, 1.15],
      ],
      c: '#7b4426',
    },
    {
      p: [
        [14.46, fy + 0.002, 0.62],
        [14.52, fy + 0.002, 0.62],
        [14.52, fy + 0.002, 0.68],
        [14.46, fy + 0.002, 0.68],
      ],
      c: '#e3b94e',
    },
  ]
  const walls = {
    v: [
      [x0, y0, 0],
      [x1, y0, 0],
      [x1, y1, 0],
      [x0, y1, 0],
      [x0, y0, h],
      [x1, y0, h],
      [x1, y1, h],
      [x0, y1, h],
      [x0, ym, ridge],
      [x1, ym, ridge],
    ],
    f: [
      { i: [3, 2, 6, 7], c: '#f1e6d2', decals: [...win(12.95, 13.65, 0.62, 1.2), ...door, ...win(14.95, 15.65, 0.62, 1.2)] },
      { i: [0, 1, 5, 4], c: '#f1e6d2' },
      { i: [1, 2, 6, 9, 5], c: '#f1e6d2', decals: endWin(2.9, 3.7, 0.62, 1.2) },
      { i: [0, 3, 7, 8, 4], c: '#f1e6d2' },
    ],
  }
  // Roof slopes: tiles with darker courses.
  const o = 0.32
  const slab = (yE) => {
    const zE = h - (o * (ridge - h)) / Math.abs(yE - ym) // the slope carried on past the wall
    const yEo = yE + Math.sign(yE - ym) * o
    const top = (t) => [yEo + (ym - yEo) * t, zE + (ridge + 0.08 - zE) * t + 0.004]
    const courses = [0.18, 0.36, 0.54, 0.72, 0.88].map((t) => {
      const [ya, za] = top(t)
      const [yb, zb2] = top(t + 0.025)
      return {
        p: [
          [x0 - o, ya, za],
          [x1 + o, ya, za],
          [x1 + o, yb, zb2],
          [x0 - o, yb, zb2],
        ],
        c: '#8f3a22',
      }
    })
    return {
      v: [
        [x0 - o, yEo, zE],
        [x1 + o, yEo, zE],
        [x1 + o, ym, ridge + 0.08],
        [x0 - o, ym, ridge + 0.08],
        [x0 - o, yEo, zE - 0.1],
        [x1 + o, yEo, zE - 0.1],
        [x1 + o, ym, ridge - 0.02],
        [x0 - o, ym, ridge - 0.02],
      ],
      f: [
        { i: [0, 1, 2, 3], c: '#b84a2c', decals: courses },
        { i: [4, 5, 6, 7], c: '#7a2f1c' },
        { i: [0, 1, 5, 4], c: '#8a3520' },
        { i: [1, 2, 6, 5], c: '#8a3520' },
        { i: [0, 3, 7, 4], c: '#8a3520' },
      ],
    }
  }
  const list = [
    faces(box([x0 - 0.1, y0 - 0.1, 0], [x1 + 0.1, y1 + 0.1, 0.14], '#bdb5a5'), null, 'plinth'),
    faces(walls, null, 'walls'),
    faces(slab(y0), null, 'roofB'),
    faces(box([x0 + 0.75, ym - 0.95, 1.9], [x0 + 1.2, ym - 0.5, 2.95], '#a26e58', {}, { top: '#5b4136' }), null, 'chim'),
    faces(slab(y1), null, 'roofF'),
    faces(box([13.9, y1, 0], [14.7, y1 + 0.38, 0.1], '#cfc8b8'), null, 'step'),
  ].flat()
  const outline = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]
  return (
    <g>
      <polygon points={shadow(outline, 1.9)} fill="#0d1f14" opacity="0.28" filter="url(#wlSoft)" />
      <polygon
        points={pts([
          [13.95, 5.38, 0],
          [14.65, 5.38, 0],
          [14.65, 6.1, 0],
          [13.95, 6.1, 0],
        ])}
        fill="#d9d1bf"
      />
      {list.map((f) => (
        <polygon key={f.key} points={f.points} fill={f.fill} stroke={f.fill} strokeWidth="0.5" strokeLinejoin="round" />
      ))}
    </g>
  )
}

/** A leafy tree: soft shadow, tapered trunk, layered canopy that sways gently. */
function Tree({ x, y, s = 1, delay = 0, sway = true }) {
  const [cx, cy] = iso(x, y)
  const [sx, sy] = iso(x + 0.95 * s, y - 0.6 * s)
  const blobs = [
    [0, 6, 25, 'url(#wlLeafDark)'],
    [-15, -2, 18, 'url(#wlLeaf)'],
    [15, 0, 19, 'url(#wlLeaf)'],
    [-4, -16, 20, 'url(#wlLeaf)'],
    [9, -24, 14, 'url(#wlLeaf)'],
    [-12, -26, 12, 'url(#wlLeaf)'],
  ]
  return (
    <g>
      <ellipse
        cx={(cx + sx) / 2 + 6 * s}
        cy={(cy + sy) / 2 + 2}
        rx={34 * s}
        ry={13 * s}
        fill="#0d1f14"
        opacity={sway ? 0.26 : 0.2}
        filter={sway ? 'url(#wlSoft)' : undefined}
      />
      <path d={`M${cx - 4 * s},${cy} L${cx - 2.2 * s},${cy - 36 * s} L${cx + 2.2 * s},${cy - 36 * s} L${cx + 4 * s},${cy} Z`} fill="url(#wlTrunk)" />
      <g className={sway ? 'wl-sway' : undefined} style={sway ? { transformOrigin: `${cx}px ${cy}px`, animationDelay: `${delay}s` } : undefined}>
        {blobs.map(([dx, dy, r, fill], k) => (
          <circle key={k} cx={cx + dx * s} cy={cy - 52 * s + dy * s} r={r * s} fill={fill} />
        ))}
      </g>
    </g>
  )
}

function Bush({ x, y, s = 1 }) {
  const [cx, cy] = iso(x, y)
  return (
    <g>
      <ellipse cx={cx + 6 * s} cy={cy + 2} rx={16 * s} ry={6 * s} fill="#0d1f14" opacity="0.25" filter="url(#wlSoft)" />
      <circle cx={cx - 6 * s} cy={cy - 7 * s} r={9 * s} fill="url(#wlLeafDark)" />
      <circle cx={cx + 5 * s} cy={cy - 8 * s} r={10 * s} fill="url(#wlLeaf)" />
      <circle cx={cx - 1 * s} cy={cy - 13 * s} r={8 * s} fill="url(#wlLeaf)" />
    </g>
  )
}

/*
 * Trees all over the field (the scene fills the whole page). Placed on a jittered grid with a fixed seed, so
 * they're the same on every visit, and kept clear of the road, the lot and the house so they never hide the car.
 */
const FOREST = (() => {
  let seed = 7
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const clear = [
    { x: [-60, 60], y: [5.3, 12.4] }, // road and footpaths, with room for canopies to lean over
    { x: [1.6, 12.2], y: [0.9, 7.2] }, // parking lot
    { x: [11.9, 17.2], y: [0.7, 6.5] }, // house and its path
  ]
  const trees = []
  for (let gx = -30; gx <= 40; gx += 2.5) {
    for (let gy = -24; gy <= 34; gy += 2.5) {
      const x = gx + (rand() - 0.5) * 1.8
      const y = gy + (rand() - 0.5) * 1.8
      const keep = rand() > 0.85 // about one in seven grid spots gets a tree
      const s = 0.72 + rand() * 0.42
      if (!keep || clear.some((c) => x > c.x[0] && x < c.x[1] && y > c.y[0] && y < c.y[1])) continue
      const [sx, sy] = iso(x, y)
      if (sx < -1250 || sx > 1400 || sy < -330 || sy > 760) continue // well beyond any screen
      trees.push({ x, y, s, front: y > 9 || x > 11.6, key: `${gx},${gy}` })
    }
  }
  return trees.sort((a, b) => a.x + a.y - (b.x + b.y))
})()

/** A flat strip on the ground (painted line, path), as a polygon. */
const strip = (x0, y0, x1, y1, z = 0.004) =>
  pts([
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ])

function Footpath({ x0, x1, y0, y1, id }) {
  const tiles = []
  for (let x = Math.ceil(Math.max(x0, -30)); x < Math.min(x1, 40); x += 1) {
    tiles.push({
      p: [
        [x, y0, 0.124],
        [x + 0.03, y0, 0.124],
        [x + 0.03, y1, 0.124],
        [x, y1, 0.124],
      ],
      c: '#b3ab98',
    })
  }
  const list = faces(box([x0, y0, 0], [x1, y1, 0.12], '#d3ccba', { top: tiles }, { left: '#a8a08d', right: '#a8a08d' }), null, id)
  return list.map((f) => <polygon key={f.key} points={f.points} fill={f.fill} stroke={f.fill} strokeWidth="0.4" />)
}

function Defs() {
  return (
    <defs>
      <radialGradient id="wlGrass" cx="50%" cy="45%" r="70%">
        <stop offset="0" stopColor="#165b58" />
        <stop offset="1" stopColor="#124443" />
      </radialGradient>
      <pattern id="wlGrassTex" width="9" height="7" patternUnits="userSpaceOnUse">
        <rect x="1" y="1" width="1.2" height="2.2" fill="#042928" opacity="0.25" />
        <rect x="5.5" y="3.5" width="1.1" height="2" fill="#5eead4" opacity="0.06" />
      </pattern>
      <pattern id="wlTarmacTex" width="5" height="5" patternUnits="userSpaceOnUse">
        <rect x="0.5" y="1" width="1" height="1" fill="#ffffff" opacity="0.07" />
        <rect x="3" y="3.2" width="1" height="1" fill="#000000" opacity="0.12" />
      </pattern>
      <radialGradient id="wlLeaf" cx="35%" cy="30%" r="75%">
        <stop offset="0" stopColor="#9dd77c" />
        <stop offset="0.55" stopColor="#4f9d47" />
        <stop offset="1" stopColor="#2c6b2f" />
      </radialGradient>
      <radialGradient id="wlLeafDark" cx="40%" cy="35%" r="75%">
        <stop offset="0" stopColor="#4c8f43" />
        <stop offset="1" stopColor="#1f4f25" />
      </radialGradient>
      <radialGradient id="wlHelmet" cx="35%" cy="30%" r="70%">
        <stop offset="0" stopColor="#fde68a" />
        <stop offset="0.6" stopColor="#f59e0b" />
        <stop offset="1" stopColor="#b45309" />
      </radialGradient>
      <linearGradient id="wlTrunk" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8a5a3a" />
        <stop offset="1" stopColor="#5a3820" />
      </linearGradient>
      <filter id="wlSoft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
      <filter id="wlGlowLight" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="1.6" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  )
}

const layer = 'absolute inset-0 block size-full'

export default function ParkingScene() {
  // People who've asked for less motion see the finished scene.
  const [still] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [tx, ty] = iso(TARGET_X, BAY_Y)
  // Portrait: show the whole scene (the ground runs on past it); otherwise fill the page.
  const portrait = usePortrait()
  const view = portrait ? { viewBox: VIEWBOX_PORTRAIT, preserveAspectRatio: 'xMidYMid meet' } : { viewBox: VIEWBOX, preserveAspectRatio: 'xMidYMid slice' }
  const bay = strip(TARGET_X - 0.92, 2.5, TARGET_X + 0.92, 6.95, 0.006)
  const dashes = []
  for (let x = -40; x < 50; x += 2.4) dashes.push(x)

  return (
    <div
      className="absolute inset-0"
      style={{ '--car-at': `${PARKED_AT}s` }}
      role="img"
      aria-label="A car drives along the road and parks in the empty space between a parked car and a parked motorbike, next to a house and trees"
    >
      {/* Layer 1: ground and everything behind the moving car */}
      <svg {...view} className={layer} aria-hidden="true">
        <Defs />
        <polygon
          points={pts([
            [-60, -40, 0],
            [60, -40, 0],
            [60, 50, 0],
            [-60, 50, 0],
          ])}
          fill="url(#wlGrass)"
        />
        <polygon
          points={pts([
            [-60, -40, 0],
            [60, -40, 0],
            [60, 50, 0],
            [-60, 50, 0],
          ])}
          fill="url(#wlGrassTex)"
        />

        {/* Lot: tarmac, a kerb at the back, bay lines and wheel stops */}
        <polygon points={strip(LOT.x[0], LOT.y[0], LOT.x[1], LOT.y[1], 0)} fill="#596164" />
        <polygon points={strip(LOT.x[0], LOT.y[0], LOT.x[1], LOT.y[1], 0)} fill="url(#wlTarmacTex)" />
        {faces(box([LOT.x[0] - 0.15, LOT.y[0] - 0.22, 0], [LOT.x[1] + 0.15, LOT.y[0], 0.12], '#cfc8b6'), null, 'lotkerb').map((f) => (
          <polygon key={f.key} points={f.points} fill={f.fill} stroke={f.fill} strokeWidth="0.4" />
        ))}
        <g fill="#f4f4ef" opacity="0.92">
          <polygon points={strip(BAY_LINES[0] - 0.04, 2.36, BAY_LINES.at(-1) + 0.04, 2.44)} />
          {BAY_LINES.map((x) => (
            <polygon key={x} points={strip(x - 0.045, 2.4, x + 0.045, ROAD[0] - 0.02)} />
          ))}
        </g>
        <polygon className="wl-bay-glow" points={bay} fill="#5eead4" />
        <polygon className="wl-bay-booked" points={bay} fill="#5eead4" />
        {[4, 6, 8, 10].flatMap((x) =>
          faces(box([x - 0.42, 2.62, 0], [x + 0.42, 2.84, 0.1], '#d8d2c4'), null, `stop${x}`).map((f) => (
            <polygon key={f.key} points={f.points} fill={f.fill} stroke={f.fill} strokeWidth="0.4" />
          )),
        )}

        {/* Far footpath (broken by the lot entrance), road, near footpath */}
        <Footpath x0={-60} x1={LOT.x[0]} y0={6.1} y1={ROAD[0]} id="fpL" />
        <Footpath x0={LOT.x[1]} x1={60} y0={6.1} y1={ROAD[0]} id="fpR" />
        <polygon points={strip(-60, ROAD[0], 60, ROAD[1], 0)} fill="#3e4447" />
        <polygon points={strip(-60, ROAD[0], 60, ROAD[1], 0)} fill="url(#wlTarmacTex)" />
        <g fill="#f1f1ea" opacity="0.9">
          <polygon points={strip(-60, ROAD[0] + 0.12, LOT.x[0], ROAD[0] + 0.19)} />
          <polygon points={strip(LOT.x[1], ROAD[0] + 0.12, 60, ROAD[0] + 0.19)} />
          <polygon points={strip(-60, ROAD[1] - 0.19, 60, ROAD[1] - 0.12)} />
          {dashes.map((x) => (
            <polygon key={x} points={strip(x, LANE - 0.04, x + 1.3, LANE + 0.04)} />
          ))}
        </g>
        <Footpath x0={-60} x1={60} y0={ROAD[1]} y1={ROAD[1] + 0.95} id="fpN" />

        {/* Behind the moving car */}
        {FOREST.filter((t) => !t.front).map((t) => (
          <Tree key={t.key} x={t.x} y={t.y} s={t.s} sway={false} />
        ))}
        <Tree x={1.4} y={0.4} delay={-0.4} />
        <Tree x={-0.6} y={4.2} s={0.85} delay={-2} />
        <Car id="p1" color="#eef0f1" pose={{ x: 4, y: BAY_Y, h: -90 }} />
        <g className="wl-pin" transform={`translate(${tx} ${ty})`}>
          {/* soft shadow where the pin points, then the pin itself (70% of the original) */}
          <ellipse cx="0" cy="0" rx="6.5" ry="2.5" fill="#0d1f14" opacity="0.35" filter="url(#wlSoft)" />
          <g transform="translate(0 -15) scale(0.7)">
            <path d="M0,20 C-6,10 -18,2 -18,-12 A18,18 0 1 1 18,-12 C18,2 6,10 0,20 Z" fill="#14b8a6" stroke="#ffffff" strokeWidth="1.6" />
            <circle cx="0" cy="-12" r="11" fill="#ffffff" />
            <text x="0" y="-5.5" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f766e" fontFamily="Plus Jakarta Sans, sans-serif">
              P
            </text>
          </g>
        </g>
      </svg>

      {/* Layer 2: the moving car */}
      <svg {...view} className={layer} aria-hidden="true">
        <DrivingCar still={still} />
      </svg>

      {/* Layer 3: in front of the moving car */}
      <svg {...view} className={layer} aria-hidden="true">
        {/* A motorbike already parked in the bay to the right */}
        <Bike pose={{ x: 8, y: 4.3, h: -90 }} riderGone />
        {/* Trees behind the house, then the house, then everything nearer */}
        {FOREST.filter((t) => t.front && t.x + t.y < 17.6).map((t) => (
          <Tree key={t.key} x={t.x} y={t.y} s={t.s} sway={false} />
        ))}
        <House />
        <Bush x={12.95} y={5.45} />
        <Bush x={15.7} y={5.45} s={1.1} />
        {FOREST.filter((t) => t.front && t.x + t.y >= 17.6).map((t) => (
          <Tree key={t.key} x={t.x} y={t.y} s={t.s} sway={false} />
        ))}
        <Tree x={17.7} y={2.6} delay={-0.8} />
        <Tree x={0.3} y={11.8} s={0.95} delay={-2.4} />
        <Tree x={12.6} y={11.9} delay={-0.2} />
        <Bush x={6.4} y={11.4} s={1.2} />
      </svg>
    </div>
  )
}
