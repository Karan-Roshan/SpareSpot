import mongoose from 'mongoose'

// One pending login code per login ("email:you@example.com", or "+91…" for mobile login).
// MongoDB deletes expired documents automatically (TTL index).
const otpSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
})
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export default mongoose.model('Otp', otpSchema)
