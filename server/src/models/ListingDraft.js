import mongoose from 'mongoose'

// The host's unfinished "Rent out my space" answers, one per user.
const listingDraftSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
)

export default mongoose.model('ListingDraft', listingDraftSchema)
