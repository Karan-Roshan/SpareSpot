import mongoose from 'mongoose'
import { Router } from 'express'
import { Booking, Spot } from '../models/index.js'
import { overlapFilter } from '../services/bookings.js'
import { checkAvailability } from '../services/bookingRules.js'
import { liveSpotFilter } from '../services/listingSchema.js'
import { PUBLIC_FIELDS, toPublicSpot } from '../services/publicSpot.js'
import { spotReviews } from '../services/reviews.js'
import { readToken } from '../services/auth.js'

const router = Router()

/** The signed-in user's id when a valid token is sent (search also works signed out). */
function optionalUserId(req) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) return null
  try {
    const id = readToken(token)
    return mongoose.isValidObjectId(id) ? id : null
  } catch {
    return null
  }
}

// GET /api/spots?lat=&lng=&from=&to=&radius=&monthly=1
// Nearby live spots. With from/to (hourly), only spots open for the whole of [from, to) are returned,
// including overnight stays when the space is open through midnight. Each spot says whether it is free then:
// booked spots stay in the list (the map shows them greyed out) with available: false.
router.get('/', async (req, res, next) => {
  try {
    const lat = Number(req.query.lat)
    const lng = Number(req.query.lng)
    const radius = Math.min(Number(req.query.radius) || 3000, 10_000) // metres
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'lat and lng are required numbers' })
    }

    // A host searching for parking doesn't see their own spaces (they can't book them).
    const me = optionalUserId(req)
    const spots = await Spot.find({
      ...liveSpotFilter(),
      ...(me && { hostId: { $ne: me } }),
      location: { $near: { $geometry: { type: 'Point', coordinates: [lng, lat] }, $maxDistance: radius } },
    })
      .select(PUBLIC_FIELDS)
      .populate('hostId', 'fullName kycStatus')
      .slice('photos', 1)
      .limit(50)
      .lean()
      .then((list) => list.map((s) => toPublicSpot(s)))

    const from = req.query.from ? new Date(req.query.from) : null
    const to = req.query.to ? new Date(req.query.to) : null
    if (!from || !to || isNaN(from) || isNaN(to) || to <= from) return res.json({ spots: spots.map((s) => ({ ...s, available: true })) })

    // Hourly searches only show spaces whose opening hours cover the whole stay (monthly passes run round the clock).
    const monthly = req.query.monthly === '1'
    const open = monthly ? spots : spots.filter((s) => !checkAvailability(s.availability, from, to))
    const busy = await Booking.distinct('spotId', {
      ...overlapFilter({ $in: open.map((s) => s._id) }, from, to),
    })
    const busyIds = new Set(busy.map(String))
    res.json({ spots: open.map((s) => ({ ...s, available: !busyIds.has(s.id) })) })
  } catch (err) {
    next(err)
  }
})

// GET /api/spots/:id/reviews  What drivers said about a space, with the star breakdown.
router.get('/:id/reviews', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Spot not found' })
    const exists = await Spot.exists({ _id: req.params.id, ...liveSpotFilter() })
    if (!exists) return res.status(404).json({ error: 'Spot not found' })
    res.json(await spotReviews(req.params.id, Math.min(Number(req.query.limit) || 20, 50)))
  } catch (err) {
    next(err)
  }
})

// GET /api/spots/:id?from=&to=  Public details of one listed space, with all photos.
router.get('/:id', async (req, res, next) => {
  try {
    const spot = await Spot.findOne({ _id: req.params.id, ...liveSpotFilter() })
      .select(PUBLIC_FIELDS)
      .populate('hostId', 'fullName kycStatus')
      .lean()
    if (!spot) return res.status(404).json({ error: 'Spot not found' })
    // "120 bookings" on the spot page: confirmed, live and finished ones.
    const bookingCount = await Booking.countDocuments({ spotId: spot._id, status: { $in: ['booked', 'active', 'completed'] } })
    // With ?from=&to=, also say whether it is free for that time (as in search).
    const from = req.query.from ? new Date(req.query.from) : null
    const to = req.query.to ? new Date(req.query.to) : null
    const available = from && to && !isNaN(from) && !isNaN(to) && to > from ? !(await Booking.exists(overlapFilter(spot._id, from, to))) : true
    res.json({ spot: { ...toPublicSpot(spot, { allPhotos: true }), bookingCount, available } })
  } catch (err) {
    next(err)
  }
})

export default router
