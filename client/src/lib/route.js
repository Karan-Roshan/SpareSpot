import { ROAD_FACTOR, distanceMetres, travelMinutes, travelMode } from './spotsApi.js'

/*
 * Road route for a vehicle from the free OpenStreetMap routing service run by FOSSGIS (OSRM, car profile;
 * two-wheelers use the same roads). No API key; fair use only.
 * Resolves to { coordinates: [[lng, lat], ...], distance (m), duration (s), type, exact }.
 * The time comes from the road distance at city traffic speeds for the vehicle, since OSRM assumes empty roads.
 * If the service cannot be reached, falls back to a straight line (exact: false).
 */
export async function fetchDrivingRoute(from, to, type, signal) {
  const url = `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
  try {
    const timeout = AbortSignal.timeout(8000)
    const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const route = data.code === 'Ok' && data.routes?.[0]
    if (!route) throw new Error('No route')
    // The service snaps both ends to the nearest path; add the last few metres so the line
    // reaches the space marker and the location pin exactly.
    const start = [from.lng, from.lat]
    const end = [to.lng, to.lat]
    const coordinates = [start, ...route.geometry.coordinates, end]
    return { coordinates, distance: route.distance, duration: travelMinutes(route.distance, type) * 60, type, exact: true }
  } catch (err) {
    if (signal?.aborted) throw err
    const distance = distanceMetres(from, to)
    return {
      coordinates: [
        [from.lng, from.lat],
        [to.lng, to.lat],
      ],
      distance,
      duration: travelMinutes(distance * ROAD_FACTOR, type) * 60,
      type,
      exact: false,
    }
  }
}

/**
 * Road distances (m) from one point to many, in a single request (OSRM table service), so a search
 * can show the real drive time for every space before the list appears.
 * Resolves to an array in the same order as `points`; an entry is null if that one has no road route.
 * If the service can't be reached (or takes over 6 s), every entry is null and callers fall back to estimates.
 */
export async function fetchRoadDistances(from, points, signal) {
  if (!points.length) return []
  const coords = [from, ...points].map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';')
  const url = `https://routing.openstreetmap.de/routed-car/table/v1/driving/${coords}?sources=0&annotations=distance`
  try {
    const timeout = AbortSignal.timeout(6000)
    const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const row = data.code === 'Ok' && data.distances?.[0]
    if (!row) throw new Error('No distances')
    return row.slice(1).map((d) => (Number.isFinite(d) ? d : null))
  } catch (err) {
    if (signal?.aborted) throw err
    return points.map(() => null)
  }
}

/** "3.4 km · 10 min drive" (or "min ride" for a bike space) */
export function routeLabel(route) {
  const mins = Math.max(1, Math.round(route.duration / 60))
  const dist = route.distance < 1000 ? `${Math.round(route.distance / 10) * 10} m` : `${(route.distance / 1000).toFixed(1)} km`
  return `${route.exact ? '' : '≈ '}${dist} · ${mins} min ${travelMode(route.type).verb}`
}
