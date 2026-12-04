import mongoose from 'mongoose'

export const ACTIVE_BOOKING_STATUSES = ['pending_payment', 'booked', 'active']

const bookingSchema = new mongoose.Schema(
  {
    spotId: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', required: true },
    driverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vehicleNo: { type: String, required: true, uppercase: true, trim: true },
    contactPhone: { type: String, match: /^\+91[6-9]\d{9}$/ }, // in case the host needs to reach the driver
    months: { type: Number, min: 1, max: 12 }, // set for monthly bookings
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    amount: { type: Number, required: true }, // what the host's spot costs for this slot (₹)
    driverFee: { type: Number, default: 0 },
    commission: { type: Number, required: true },
    hostEarning: { type: Number, required: true },
    otp: { type: String, required: true, select: false }, // gate code; only shown to the driver
    status: {
      type: String,
      enum: [...ACTIVE_BOOKING_STATUSES, 'completed', 'cancelled'],
      default: 'pending_payment',
    },
    cancelledAt: Date,
    refunded: Boolean, // set when cancelled: whether the driver got their money back (by the space's policy)
    hiddenForDriver: { type: Boolean, default: undefined }, // the driver removed it from My bookings (kept for the host)
    checkedInAt: Date,
    checkedOutAt: Date,
    isDemo: { type: Boolean, default: undefined }, // sample data from scripts/seedDemo.js
  },
  { timestamps: true },
)

// Supports the overlap query: same spot, live status, start < newEnd, end > newStart.
bookingSchema.index({ spotId: 1, status: 1, start: 1, end: 1 })

export default mongoose.model('Booking', bookingSchema)
