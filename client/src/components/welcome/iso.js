// A tiny isometric 3D renderer for the welcome scene.
//
// World units: x runs along the road (down-right on screen), y towards the viewer's left (down-left),
// z is up. Solids are convex: a list of vertices and faces. Faces turned away from the viewer are skipped,
// and every visible face is shaded by how much it faces the sun, so shapes read as solid objects.

export const U = 34 // pixels per world unit
const C = 0.866
const S = 0.5

export const iso = (x, y, z = 0) => [(x - y) * C * U, (x + y) * S * U - z * U]
export const pts = (list) =>
  list
    .map((p) =>
      iso(...p)
        .map((n) => n.toFixed(1))
        .join(','),
    )
    .join(' ')

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a) => {
  const l = Math.hypot(...a) || 1
  return a.map((v) => v / l)
}
const mean = (list) => [0, 1, 2].map((k) => list.reduce((s, p) => s + p[k], 0) / list.length)

const VIEW = norm([1, 1, 1]) // towards the viewer
export const SUN = norm([-0.55, 0.35, 1]) // towards the sun (upper left), so shadows fall to the right

/** Lightens (f > 1) or darkens (f < 1) a colour given as #rrggbb or rgb(r,g,b). */
export function shade(color, f) {
  let rgb
  if (color.startsWith('rgb')) rgb = color.match(/\d+/g).map(Number)
  else {
    const n = parseInt(color.slice(1), 16)
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const c = rgb.map((v) => Math.round(Math.max(0, Math.min(255, v * f))))
  return `rgb(${c.join(',')})`
}
const lit = (hex, n) => shade(hex, 0.6 + 0.47 * Math.max(0, dot(n, SUN)))

/** Turns a local point by `h` degrees around z and moves it to (x, y). */
export function place([px, py, pz], pose) {
  if (!pose) return [px, py, pz]
  const r = ((pose.h ?? 0) * Math.PI) / 180
  return [pose.x + px * Math.cos(r) - py * Math.sin(r), pose.y + px * Math.sin(r) + py * Math.cos(r), pz]
}

/** Is a local direction (in the xy plane) turned towards the viewer at this pose? */
export function facesViewer([dx, dy], pose) {
  const r = (((pose && pose.h) ?? 0) * Math.PI) / 180
  return dx * Math.cos(r) - dy * Math.sin(r) + (dx * Math.sin(r) + dy * Math.cos(r)) > 0
}

/**
 * The visible faces of a convex solid, back to front within the solid isn't needed (convex).
 * solid: { v: [[x,y,z]…], f: [{ i: [vertex indexes], c: '#hex', flat?: true, decals?: [{ p: [[x,y,z]…], c, glow? }] }] }
 */
export function faces(solid, pose, key) {
  const world = solid.v.map((p) => place(p, pose))
  const centre = mean(world)
  const out = []
  solid.f.forEach((face, fi) => {
    const P = face.i.map((k) => world[k])
    let n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0])))
    if (dot(n, sub(mean(P), centre)) < 0) n = n.map((v) => -v)
    if (dot(n, VIEW) <= 0.002) return
    out.push({ key: `${key}-${fi}`, points: pts(P), fill: face.flat ? face.c : lit(face.c, n) })
    face.decals?.forEach((d, di) => {
      out.push({ key: `${key}-${fi}-${di}`, points: pts(d.p.map((p) => place(p, pose))), fill: d.glow ? d.c : lit(d.c, n), glow: d.glow })
    })
  })
  return out
}

/** A box from (x0, y0, z0) to (x1, y1, z1), optionally with decals per side: { top, front(+x), back(-x), left(+y), right(-y) }. */
export function box([x0, y0, z0], [x1, y1, z1], c, decals = {}, colors = {}) {
  return {
    v: [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y1, z0],
      [x0, y1, z0],
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    f: [
      { i: [4, 5, 6, 7], c: colors.top ?? c, decals: decals.top },
      { i: [1, 2, 6, 5], c: colors.front ?? c, decals: decals.front },
      { i: [0, 3, 7, 4], c: colors.back ?? c, decals: decals.back },
      { i: [3, 2, 6, 7], c: colors.left ?? c, decals: decals.left },
      { i: [0, 1, 5, 4], c: colors.right ?? c, decals: decals.right },
    ],
  }
}

/** A prism: a convex profile in the x–z plane, extruded across y from -w to w (optionally narrower on top). */
export function prism(profile, w, faceColors, sideColor, sideDecals = {}) {
  const v = [...profile.map(([x, z]) => [x, -w, z]), ...profile.map(([x, z]) => [x, w, z])]
  const n = profile.length
  return {
    v,
    f: [
      { i: profile.map((_, k) => k), c: sideColor, decals: sideDecals.right },
      { i: profile.map((_, k) => n + k), c: sideColor, decals: sideDecals.left },
      ...profile.map((_, k) => {
        const k2 = (k + 1) % n
        const fc = faceColors[k]
        return { i: [k, k2, n + k2, n + k], c: typeof fc === 'object' ? fc.c : fc, decals: typeof fc === 'object' ? fc.decals : undefined }
      }),
    ],
  }
}

/** The shadow a solid of height h with this ground outline casts: the outline and its copy pushed away from the sun. */
export function shadow(outline, h) {
  const dx = (-SUN[0] / SUN[2]) * h
  const dy = (-SUN[1] / SUN[2]) * h
  const all = [...outline, ...outline.map(([x, y]) => [x + dx, y + dy])]
  // Convex hull (monotone chain).
  const p = all.map(([x, y]) => [x, y]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list) => {
    const h2 = []
    for (const q of list) {
      while (h2.length >= 2 && turn(h2.at(-2), h2.at(-1), q) <= 0) h2.pop()
      h2.push(q)
    }
    h2.pop()
    return h2
  }
  return pts([...half(p), ...half([...p].reverse())].map(([x, y]) => [x, y, 0]))
}
