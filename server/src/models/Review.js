import mongoose from 'mongoose'

// A driver's rating of a space after a completed booking. One review per booking.
// The space's overall rating (Spot.rating / reviewCount) is the average of these; see services/reviews.js.
const reviewSchema = new mongoose.Schema(
  {
    spotId: { type: mongoose.Schema.Types.ObjectId, ref: 'Spot', required: true, index: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    driverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, trim: true, maxlength: 500 },
    isDemo: { type: Boolean, default: undefined }, // sample data from scripts/seedDemo.js
  },
  { timestamps: true },
)

export default mongoose.model('Review', reviewSchema)
