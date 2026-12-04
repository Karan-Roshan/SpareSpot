import mongoose from 'mongoose'

const paymentSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    paymentId: String,
    method: { type: String, enum: ['card', 'upi'] }, // how the driver paid (test payments only for now)
    last4: String, // last 4 digits of the card; full card numbers are never stored
    amount: { type: Number, required: true }, // ₹, total charged to driver
    status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created' },
    payoutStatus: { type: String, enum: ['pending', 'paid', 'on_hold'], default: 'pending' },
  },
  { timestamps: true },
)

export default mongoose.model('Payment', paymentSchema)
