import mongoose from 'mongoose'

const vehicleSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, uppercase: true, trim: true }, // e.g. KA01AB1234
    type: { type: String, enum: ['car', 'bike'], default: 'car' },
    isEv: { type: Boolean, default: false },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    phone: { type: String, match: /^\+91[6-9]\d{9}$/ }, // asked for after the first login; unique when set (index below)
    fullName: { type: String, trim: true, maxlength: 80 },
    email: { type: String, lowercase: true, trim: true, maxlength: 254 }, // login identity; unique when set (index below)
    photo: { type: String }, // small square JPEG data URL (move to Cloudinary later)
    address: {
      line: { type: String, trim: true, maxlength: 200 },
      city: { type: String, trim: true, maxlength: 60 },
      pincode: { type: String, match: /^[1-9]\d{5}$/ },
    },
    roles: { type: [String], enum: ['driver', 'host', 'admin'], default: ['driver'] },
    vehicles: [vehicleSchema],
    kycStatus: { type: String, enum: ['none', 'pending', 'verified', 'rejected'], default: 'none' },
    savedSpots: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Spot' }], // "Saved" favourites, newest first
    isDemo: { type: Boolean, default: undefined }, // sample host/driver added by scripts/seedDemo.js
  },
  { timestamps: true },
)

// Unique only when present: accounts start with just an email and add a mobile number after verifying.
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } })
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } })

/** The shape the website works with. */
userSchema.methods.toClient = function toClient() {
  return {
    id: String(this._id),
    mobile: this.phone ? this.phone.slice(3) : '',
    fullName: this.fullName ?? '',
    email: this.email ?? '',
    photo: this.photo ?? '',
    addressLine: this.address?.line ?? '',
    city: this.address?.city ?? '',
    pincode: this.address?.pincode ?? '',
    roles: this.roles,
    vehicles: (this.vehicles ?? []).map((v) => ({ number: v.number, type: v.type })),
  }
}

export default mongoose.model('User', userSchema)
