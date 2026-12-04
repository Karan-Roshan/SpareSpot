import mongoose from 'mongoose'

const societySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    approvalRequired: { type: Boolean, default: true },
    contact: { name: String, phone: String, email: String },
  },
  { timestamps: true },
)

societySchema.index({ location: '2dsphere' })

export default mongoose.model('Society', societySchema)
