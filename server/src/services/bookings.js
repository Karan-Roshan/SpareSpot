import mongoose from 'mongoose'
import { Booking, Payment, Spot, ACTIVE_BOOKING_STATUSES } from '../models/index.js'
import { checkAvailability, generateOtp, priceBooking } from './bookingRules.js'
import { liveSpotFilter } from './listingSchema.js'

export class BookingError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

/** Query filter for live bookings on a spot that overlap [start, end). */
export const overlapFilter = (spotId, start, end) => ({
  spotId,
  status: { $in: ACTIVE_BOOKING_STATUSES },
  start: { $lt: end },
  end: { $gt: start },
})

/**
 * Create a booking without ever double-booking a spot.
 *
 * The clash check and insert run in one transaction, and the transaction first bumps a
 * counter on the spot document. Two concurrent bookings for the same spot therefore write
 * to the same document, so MongoDB aborts one with a write conflict instead of letting both
 * pass the check. (Transactions need a replica set — MongoDB Atlas provides one, even on the free tier.)
 */
export async function createBooking({ spotId, driverId, vehicleNo, start, end, months, contactPhone, payment }) {
  const session = await mongoose.startSession()
  try {
    let booking
    await session.withTransaction(async () => {
      const spot = await Spot.findOneAndUpdate(
        { _id: spotId, ...liveSpotFilter() },
        { $inc: { bookingLock: 1 } },
        { session, new: true },
      )
      if (!spot) throw new BookingError('Spot not found or not available for booking', 404)
      if (String(spot.hostId) === String(driverId)) throw new BookingError('You cannot book your own spot')

      if (months) {
        if (spot.bookingType === 'standard' || !spot.pricePerMonth) throw new BookingError('This space doesn’t take monthly bookings')
      } else {
        if (spot.bookingType === 'monthly' || !spot.pricePerHour) throw new BookingError('This space only takes monthly bookings')
        const reason = checkAvailability(spot.availability, start, end)
        if (reason) throw new BookingError(reason)
      }

      const clash = await Booking.exists(overlapFilter(spot._id, start, end)).session(session)
      if (clash) throw new BookingError('This spot is already booked for part of that time', 409)

      const price = priceBooking(spot, start, end, undefined, { months })
      // With a payment, the booking is confirmed straight away and its payment saved in the same transaction.
      ;[booking] = await Booking.create(
        [{ spotId, driverId, vehicleNo, start, end, months, contactPhone, ...price, otp: generateOtp(), ...(payment && { status: 'booked' }) }],
        { session },
      )
      if (payment) {
        await Payment.create(
          [
            {
              bookingId: booking._id,
              razorpayOrderId: `test_order_${booking._id}`,
              paymentId: `test_pay_${booking._id}`,
              amount: price.total,
              status: 'paid',
              method: payment.method,
              last4: payment.last4,
            },
          ],
          { session },
        )
      }
    })
    return booking
  } finally {
    await session.endSession()
  }
}
