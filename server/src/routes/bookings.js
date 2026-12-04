import mongoose from 'mongoose'
import { Router } from 'express'
import { Booking, Payment, Review, Spot, User } from '../models/index.js'
import { requireAuth } from '../middleware/auth.js'
import { createBooking } from '../services/bookings.js'
import { refreshSpotRating } from '../services/reviews.js'

const router = Router()
router.use(requireAuth)

// Indian number plates: DL3CAB1234, KA01AB1234, MH12A1234 … and Bharat series 22BH1234AB.
export const VEHICLE_NO = /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/
const MONTH_MS = 30 * 24 * 3_600_000

/** Checks the test payment details and returns what may be stored (never the full card number or CVV). */
function readTestPayment(p) {
  if (p?.method === 'upi') {
    if (!/^[\w.-]{2,}@[a-z]{2,}$/i.test(p.upiId ?? '')) return { error: 'Enter a valid UPI ID, e.g. name@okaxis' }
    return { method: 'upi' }
  }
  if (p?.method === 'card') {
    const number = String(p.number ?? '').replace(/\D/g, '')
    const [mm, yy] = String(p.expiry ?? '').split('/').map(Number)
    const expiry = new Date(2000 + yy, mm) // first day of the month after expiry
    if (number.length !== 16) return { error: 'Enter the 16-digit card number' }
    if (!(mm >= 1 && mm <= 12) || !(expiry > new Date())) return { error: 'Enter a valid expiry date (MM/YY)' }
    if (!/^\d{3}$/.test(String(p.cvv ?? ''))) return { error: 'Enter the 3-digit CVV' }
    return { method: 'card', last4: number.slice(-4) }
  }
  return { error: 'Choose how you want to pay' }
}

// POST /api/bookings — confirm a booking and pay (test payments for now).
// { spotId, start, end, months?, phone, fullName, vehicleNo, payment: { method: 'card' | 'upi', ... } }
router.post('/', async (req, res, next) => {
  try {
    const b = req.body ?? {}
    const phone = String(b.phone ?? '').replace(/\D/g, '').slice(-10)
    const fullName = String(b.fullName ?? '').trim()
    const vehicleNo = String(b.vehicleNo ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    const months = b.months ? Number(b.months) : undefined
    const start = new Date(b.start)
    const end = months ? new Date(start.getTime() + months * MONTH_MS) : new Date(b.end)
    if (!b.spotId || !mongoose.isValidObjectId(b.spotId)) return res.status(400).json({ error: 'Choose a space to book' })
    if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number', field: 'phone' })
    if (fullName.length < 2 || fullName.length > 80) return res.status(400).json({ error: 'Enter your full name', field: 'fullName' })
    if (!VEHICLE_NO.test(vehicleNo)) return res.status(400).json({ error: 'Enter a valid vehicle number, e.g. DL3CAB1234', field: 'vehicleNo' })
    if (months !== undefined && !(Number.isInteger(months) && months >= 1 && months <= 12)) return res.status(400).json({ error: 'Choose 1 to 12 months' })
    if (isNaN(start) || isNaN(end) || end <= start) return res.status(400).json({ error: 'Choose when you’re arriving and leaving' })
    if (start < new Date(Date.now() - 5 * 60_000)) return res.status(400).json({ error: 'The start time you chose has passed. Please pick a new time.' })
    const payment = readTestPayment(b.payment)
    if (payment.error) return res.status(400).json({ error: payment.error, field: 'payment' })

    const booking = await createBooking({ spotId: b.spotId, driverId: req.user.id, vehicleNo, start, end, months, contactPhone: `+91${phone}`, payment })

    // Remember the driver's name and vehicle for next time.
    const user = await User.findById(req.user.id)
    if (user) {
      user.fullName = fullName
      if (!user.vehicles.some((v) => v.number === vehicleNo)) user.vehicles.push({ number: vehicleNo, type: b.vehicleType === 'bike' ? 'bike' : 'car' })
      await user.save()
    }
    // The gate code (OTP) is returned here and in GET /me; it is excluded from other queries.
    res.status(201).json({ booking: { ...booking.toObject(), otp: booking.otp }, user: user?.toClient() })
  } catch (err) {
    next(err)
  }
})

// GET /api/bookings/me
router.get('/me', async (req, res, next) => {
  try {
    const bookings = await Booking.find({ driverId: req.user.id, hiddenForDriver: { $ne: true } })
      .select('+otp')
      .populate('spotId', 'title area district pincode address location accessMethod accessNotes spaceType type cancellation')
      .sort({ start: -1 })
      .lean()
    // My rating for each finished booking, so the page can show it or ask for one.
    const reviews = await Review.find({ bookingId: { $in: bookings.map((b) => b._id) } })
      .select('bookingId rating comment')
      .lean()
    const byBooking = new Map(reviews.map((r) => [String(r.bookingId), { rating: r.rating, comment: r.comment ?? '' }]))
    res.json({ bookings: bookings.map((b) => ({ ...b, review: byBooking.get(String(b._id)) ?? null })) })
  } catch (err) {
    next(err)
  }
})

// Hours before the start that each policy allows a free cancellation (null: never refunded).
const FREE_CANCEL_HOURS = { flexible: 1, moderate: 24, strict: null }

// POST /api/bookings/:id/cancel — cancel an upcoming booking. Refunded in full if it's within the space's
// free-cancellation window, otherwise the host keeps the payment.
router.post('/:id/cancel', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Booking not found' })
    const booking = await Booking.findOne({ _id: req.params.id, driverId: req.user.id }).populate('spotId', 'cancellation')
    if (!booking) return res.status(404).json({ error: 'Booking not found' })
    if (booking.status !== 'booked' || booking.start <= new Date()) {
      return res.status(409).json({ error: 'Only upcoming bookings can be cancelled' })
    }
    const hours = FREE_CANCEL_HOURS[booking.spotId?.cancellation ?? 'flexible']
    const refunded = hours != null && booking.start - Date.now() >= hours * 3_600_000
    booking.set({ status: 'cancelled', cancelledAt: new Date(), refunded })
    await booking.save()
    await Payment.updateMany({ bookingId: booking._id }, refunded ? { $set: { status: 'refunded', payoutStatus: 'on_hold' } } : {})
    res.json({ booking: { _id: booking._id, status: booking.status, refunded } })
  } catch (err) {
    next(err)
  }
})

// DELETE /api/bookings/:id — remove a finished or cancelled booking from My bookings.
// The record is kept (the host's earnings and payments depend on it); it's just hidden from the driver.
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Booking not found' })
    const booking = await Booking.findOne({ _id: req.params.id, driverId: req.user.id })
    if (!booking) return res.status(404).json({ error: 'Booking not found' })
    const finished = booking.status === 'completed' || booking.status === 'cancelled' || booking.end <= new Date()
    if (!finished) return res.status(409).json({ error: 'Cancel this booking first, then you can remove it' })
    booking.hiddenForDriver = true
    await booking.save()
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

// POST /api/bookings/:id/review  { rating: 1–5, comment? }
// Only the driver of a completed booking can rate it, once. The space's overall rating is then recalculated.
router.post('/:id/review', async (req, res, next) => {
  try {
    const rating = Number(req.body?.rating)
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : ''
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Choose a rating from 1 to 5 stars' })
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Booking not found' })
    const booking = await Booking.findOne({ _id: req.params.id, driverId: req.user.id }).lean()
    if (!booking) return res.status(404).json({ error: 'Booking not found' })
    if (booking.status !== 'completed') return res.status(409).json({ error: 'You can rate a space once your booking has finished' })
    if (await Review.exists({ bookingId: booking._id })) return res.status(409).json({ error: 'You have already rated this booking' })
    await Review.create({ spotId: booking.spotId, bookingId: booking._id, driverId: req.user.id, rating, comment })
    const spot = await refreshSpotRating(booking.spotId)
    res.status(201).json({ review: { rating, comment }, spot })
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({ error: 'You have already rated this booking' })
    next(err)
  }
})

// GET /api/bookings/hosting — bookings drivers made on my spaces (for earnings).
// Drivers' details stay private: only their first name and vehicle number are shared.
router.get('/hosting', async (req, res, next) => {
  try {
    const spots = await Spot.find({ hostId: req.user.id }).select('_id').lean()
    const bookings = await Booking.find({ spotId: { $in: spots.map((s) => s._id) } })
      .populate('spotId', 'title area district pincode type')
      .populate('driverId', 'fullName')
      .sort({ start: -1 })
      .limit(500)
      .lean()
    res.json({
      bookings: bookings.map(({ driverId, ...b }) => ({ ...b, driver: { firstName: driverId?.fullName?.split(' ')[0] || 'A driver' } })),
    })
  } catch (err) {
    next(err)
  }
})

export default router
