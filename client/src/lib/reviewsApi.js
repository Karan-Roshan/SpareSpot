import { api } from './api.js'

/** What drivers said about a space: { summary: { average, count, distribution }, reviews: [...] }. */
export function fetchSpotReviews(spot, { limit = 20 } = {}, signal) {
  if (spot.sample) return Promise.resolve(sampleReviews(spot, limit))
  return api(`/spots/${encodeURIComponent(spot.id)}/reviews?limit=${limit}`, { signal })
}

/** Rate a finished booking: 1–5 stars and an optional comment. Returns the space's new overall rating. */
export const rateBooking = (bookingId, { rating, comment }) =>
  api(`/bookings/${encodeURIComponent(bookingId)}/review`, { method: 'POST', body: { rating, comment } })

// ——— Dev-only sample spaces (not in the database) get a few made-up reviews to match their rating ———
const NAMES = ['Aman V.', 'Neha G.', 'Rohit M.', 'Sneha A.', 'Vikram S.', 'Pooja K.', 'Karan T.', 'Ritu B.']
const LINES = {
  5: ['Exactly as described and easy to find. Will book again.', 'Safe, clean and close to the metro. Great value.'],
  4: ['Good spot and fair price. Entrance was a bit tricky the first time.', 'Convenient and safe, slightly tight for an SUV.'],
  3: ['Decent for a few hours, but the gate took a while.'],
}
function sampleReviews(spot, limit) {
  if (spot.rating == null) return { summary: { average: null, count: 0, distribution: null }, reviews: [] }
  const seed = [...spot.id].reduce((a, c) => a + c.charCodeAt(0), 0)
  const stars = [5, 4, 5, 3, 5, 4].map((s) => Math.min(5, Math.max(3, Math.round(s - (4.6 - spot.rating)))))
  const reviews = Array.from({ length: Math.min(limit, 3, spot.reviewCount) }, (_, i) => {
    const rating = stars[(seed + i) % stars.length]
    const pool = LINES[rating]
    return {
      id: `${spot.id}-r${i}`,
      rating,
      comment: pool[(seed + i) % pool.length],
      name: NAMES[(seed + i) % NAMES.length],
      createdAt: new Date(Date.now() - (i + 1) * 5 * 86400000).toISOString(),
    }
  })
  return { summary: { average: spot.rating, count: spot.reviewCount, distribution: null }, reviews }
}
