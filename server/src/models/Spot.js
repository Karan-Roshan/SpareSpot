import mongoose from 'mongoose'

const HHMM = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/ // "24:00" = end of day

const windowSchema = new mongoose.Schema(
  {
    day: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday (IST)
    start: { type: String, match: HHMM, required: true },
    end: { type: String, match: HHMM, required: true },
  },
  { _id: false },
)

const spotSchema = new mongoose.Schema(
  {
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society' },
    title: { type: String, required: true, trim: true },

    // Step 1 — your space
    pincode: { type: String, required: true, match: /^[1-9]\d{5}$/ },
    pincodeVerified: { type: Boolean, default: false },
    area: String,
    district: String,
    state: String,
    spaceType: { type: String, enum: ['society', 'basement', 'driveway', 'garage', 'office', 'plot', 'shop'], required: true },
    count: { type: Number, min: 1, max: 99, default: 1 },

    // Step 2 — vehicle & EV
    sameSize: Boolean,
    vehicleSize: { type: String, enum: ['bike', 'hatchback', 'sedan', 'suv', 'van'], required: true },
    type: { type: String, enum: ['car', 'bike'], default: 'car' }, // for search filters
    covered: { type: Boolean, default: false },
    evCharger: { type: Boolean, default: false },
    evShare: { type: Boolean, default: false },
    wellLit: { type: Boolean, default: false },
    cctv: { type: Boolean, default: false },

    // Step 3 — availability
    bookingType: { type: String, enum: ['all', 'standard', 'monthly'], required: true },
    availability: {
      schedule: { type: String, enum: ['always', 'working', 'custom'], required: true },
      windows: [windowSchema],
      blockedDates: [{ type: String, match: /^\d{4}-\d{2}-\d{2}$/ }], // IST dates
    },
    multiEntry: { type: Boolean, default: true }, // drivers may leave and come back during a booking

    // Step 4 — pricing (₹)
    pricingMode: { type: String, enum: ['suggested', 'manual'], default: 'suggested' },
    pricePerHour: { type: Number, min: 0 },
    pricePerDay: { type: Number, min: 0 },
    pricePerMonth: { type: Number, min: 0 },
    cancellation: { type: String, enum: ['flexible', 'moderate', 'strict'], default: 'flexible' },

    // Step 5 — location, access & photos
    address: {
      line1: { type: String, required: true, trim: true },
      building: { type: String, trim: true },
      street: { type: String, required: true, trim: true },
      landmark: { type: String, trim: true },
      spotNumber: { type: String, trim: true },
    },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat] — GeoJSON order
    },
    accessMethod: { type: String, enum: ['guard', 'open', 'key', 'rfid'], required: true },
    accessNotes: { type: String, maxlength: 500 }, // private: shared after booking
    description: { type: String, maxlength: 600, trim: true }, // public
    nearby: [{ type: String, maxlength: 60, trim: true }], // public: places drivers may be heading to
    photos: [String], // JPEG data URLs for now; move to Cloudinary before launch
    permissionConfirmed: { type: Boolean, required: true },
    permissionDoc: String, // society NOC / owner's letter, collected during review

    // Step 6 — going live
    goLive: { type: String, enum: ['asap', 'date'], default: 'asap' },
    goLiveDate: String, // IST date

    // Reviews — averaged from completed bookings once reviews ship; null until the first one.
    rating: { type: Number, min: 1, max: 5, default: null },
    reviewCount: { type: Number, min: 0, default: 0 },

    isDemo: { type: Boolean, default: false }, // sample data from scripts/seedDemo.js
    isListed: { type: Boolean, default: false }, // host's on/off toggle
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }, // admin approval
    bookingLock: { type: Number, default: 0, select: false }, // bumped inside booking transactions; see services/bookings.js
  },
  { timestamps: true },
)

spotSchema.index({ location: '2dsphere' })

export default mongoose.model('Spot', spotSchema)
