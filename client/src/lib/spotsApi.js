import { api } from './api.js'
import { inr } from './earnings.js'

// The two search areas on the Find parking map, in metres. Clicking a circle picks it.
export const RADII = [5000, 10000]

/** Live spots near a point that are open for [from, to). Each has `available` (false when booked then). */
export function fetchSpots({ lat, lng, from, to, radius = 5000, monthly = false }, signal) {
  const params = new URLSearchParams({ lat, lng, radius })
  if (from && to) {
    params.set('from', new Date(from).toISOString())
    params.set('to', new Date(to).toISOString())
  }
  if (monthly) params.set('monthly', '1')
  return api(`/spots?${params}`, { signal }).then((r) => r.spots)
}

/** One listed space with all its photos; with from/to, `available` says whether it is free then. */
export function fetchSpot(id, { from, to } = {}, signal) {
  const params = new URLSearchParams()
  if (from && to) {
    params.set('from', new Date(from).toISOString())
    params.set('to', new Date(to).toISOString())
  }
  return api(`/spots/${encodeURIComponent(id)}?${params}`, { signal }).then((r) => r.spot)
}

/** Straight-line distance in metres. */
export function distanceMetres(a, b) {
  const R = 6371000
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/*
 * Travel time by the space's vehicle: a car space shows driving time, a bike space two-wheeler riding time.
 * Uses typical Indian city speeds with traffic (car about 20 km/h, two-wheeler about 25 km/h).
 * A straight line is stretched by ROAD_FACTOR, since roads are rarely direct.
 */
const CITY_SPEED_M_PER_MIN = { car: 20000 / 60, bike: 25000 / 60 }
export const ROAD_FACTOR = 1.35
export const travelMode = (type) => (type === 'bike' ? { verb: 'ride', label: 'Ride', icon: 'bike' } : { verb: 'drive', label: 'Drive', icon: 'car' })
/** Minutes to cover `roadMetres` on city roads by this vehicle. */
export const travelMinutes = (roadMetres, type) => Math.max(1, Math.round(roadMetres / (CITY_SPEED_M_PER_MIN[type] ?? CITY_SPEED_M_PER_MIN.car)))
/** "12 min drive" or "9 min ride", estimated from the straight-line distance. */
export function travelLabel(metres, type) {
  return `${travelMinutes(metres * ROAD_FACTOR, type)} min ${travelMode(type).verb}`
}

export const formatDistance = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`)

/**
 * How far a space is by road and how long it takes, the same everywhere (card, panel, map label).
 * Uses the road distance fetched with the search (spot.roadDistance); if that couldn't be fetched,
 * the straight line stretched by ROAD_FACTOR (exact: false).
 */
export function spotTravel(spot) {
  const exact = spot.roadDistance != null
  const distance = exact ? spot.roadDistance : spot.distance * ROAD_FACTOR
  return { distance, minutes: travelMinutes(distance, spot.type), exact }
}

/** Headline price for the marker and cards: hourly if offered, else daily, else monthly. */
export function priceLabel(spot) {
  if (spot.pricePerHour) return { amount: inr(spot.pricePerHour), unit: '/hr' }
  if (spot.pricePerDay) return { amount: inr(spot.pricePerDay), unit: '/day' }
  if (spot.pricePerMonth) return { amount: inr(spot.pricePerMonth), unit: '/mo' }
  return { amount: '—', unit: '' }
}

/**
 * Hourly and monthly rates side by side, e.g. "₹200/hr · ₹9,000/mo".
 * Takes { hour, day, month }; a space without an hourly rate shows its daily rate instead.
 */
export function ratesText({ hour, day, month } = {}) {
  return [hour ? `${inr(hour)}/hr` : day ? `${inr(day)}/day` : null, month ? `${inr(month)}/mo` : null].filter(Boolean).join(' · ') || '—'
}
export const spotRates = (spot) => ratesText({ hour: spot.pricePerHour, day: spot.pricePerDay, month: spot.pricePerMonth })

/**
 * What the driver pays for the searched time, with the rate it is based on.
 * Monthly searches use the monthly rate × months. Hourly searches use the hourly rate × hours
 * (the daily rate × days when a space has no hourly rate). Null when the space doesn't offer that kind of booking.
 */
export function bookingQuote(spot, { hours, months } = {}) {
  if (months) {
    if (!spot.pricePerMonth) return null
    return { total: spot.pricePerMonth * months, rate: spot.pricePerMonth, qty: months, unit: months === 1 ? 'month' : 'months', per: '/mo' }
  }
  if (!hours || hours <= 0) return null
  if (spot.pricePerHour) {
    const h = Math.ceil(hours)
    return { total: spot.pricePerHour * h, rate: spot.pricePerHour, qty: h, unit: h === 1 ? 'hour' : 'hours', per: '/hr' }
  }
  if (spot.pricePerDay) {
    const d = Math.ceil(hours / 24)
    return { total: spot.pricePerDay * d, rate: spot.pricePerDay, qty: d, unit: d === 1 ? 'day' : 'days', per: '/day' }
  }
  return null
}
export const estimateTotal = (spot, hours, months) => bookingQuote(spot, { hours, months })?.total ?? null
