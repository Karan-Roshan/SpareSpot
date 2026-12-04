import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.js'
import { Spot, User } from '../models/index.js'
import { liveSpotFilter } from '../services/listingSchema.js'
import { PUBLIC_FIELDS, toPublicSpot } from '../services/publicSpot.js'

const router = Router()
router.use(requireAuth)

const loadMe = async (req, res) => {
  const user = await User.findById(req.user.id)
  if (!user) res.status(401).json({ error: 'Your account no longer exists. Please log in again.' })
  return user
}

// GET /api/users/me
router.get('/me', async (req, res, next) => {
  try {
    const user = await loadMe(req, res)
    if (user) res.json({ user: user.toClient() })
  } catch (err) {
    next(err)
  }
})

// The mobile number is the login, so it can't be changed here (that needs a fresh OTP).
const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(80),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  addressLine: z.string().trim().max(200).optional(),
  city: z.string().trim().max(60).optional(),
  pincode: z.union([z.literal(''), z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code')]).optional(),
  photo: z
    .union([
      z.literal(''),
      z
        .string()
        .max(400_000)
        .regex(/^data:image\/(jpeg|png|webp);base64,/, 'Invalid photo'),
    ])
    .default(''),
})

// PATCH /api/users/me
router.patch('/me', async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body ?? {})
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })
    const p = parsed.data
    const user = await loadMe(req, res)
    if (!user) return
    user.set({
      fullName: p.fullName,
      email: p.email,
      photo: p.photo || undefined,
    })
    // The address fields are optional (the profile page no longer asks for them); only update them when sent.
    if (p.addressLine !== undefined || p.city !== undefined || p.pincode !== undefined) {
      user.set({ address: { line: p.addressLine || undefined, city: p.city || undefined, pincode: p.pincode || undefined } })
    }
    await user.save()
    res.json({ user: user.toClient() })
  } catch (err) {
    // The email is also the login, so two accounts can't share one.
    if (err?.code === 11000) return res.status(409).json({ error: 'This email is already used by another account.', field: 'email' })
    next(err)
  }
})

// POST /api/users/me/complete { fullName, mobile }
// The last step of signing up: a new account (created from an email) adds its name and mobile number.
// The mobile can be set once here; after that it can't be changed.
router.post('/me/complete', async (req, res, next) => {
  try {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2, 'Enter your full name').max(80),
        mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
      })
      .safeParse(req.body ?? {})
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })
    const user = await loadMe(req, res)
    if (!user) return
    const phone = `+91${parsed.data.mobile}`
    if (user.phone && user.phone !== phone) return res.status(400).json({ error: 'Your mobile number is already set and can’t be changed here.' })
    if (!user.phone && (await User.exists({ phone, _id: { $ne: user._id } }))) {
      return res.status(409).json({ error: 'This mobile number is already linked to another account.', field: 'mobile' })
    }
    user.set({ fullName: parsed.data.fullName, phone })
    await user.save()
    res.json({ user: user.toClient() })
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({ error: 'This mobile number is already linked to another account.', field: 'mobile' })
    next(err)
  }
})

// ——— Saved spaces ("Saved" favourites) ———

// GET /api/users/me/saved — saved spaces that are still live, newest first (public details only)
router.get('/me/saved', async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('savedSpots').lean()
    const ids = user?.savedSpots ?? []
    const spots = await Spot.find({ _id: { $in: ids }, ...liveSpotFilter() })
      .select(PUBLIC_FIELDS)
      .populate('hostId', 'fullName kycStatus')
      .slice('photos', 1)
      .lean()
    const byId = new Map(spots.map((s) => [String(s._id), toPublicSpot(s)]))
    res.json({ spots: ids.map((id) => byId.get(String(id))).filter(Boolean) })
  } catch (err) {
    next(err)
  }
})

// PUT /api/users/me/saved/:spotId — save a space (no-op if already saved)
router.put('/me/saved/:spotId', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.spotId)) return res.status(404).json({ error: 'Spot not found' })
    if (!(await Spot.exists({ _id: req.params.spotId, ...liveSpotFilter() }))) return res.status(404).json({ error: 'Spot not found' })
    // Newest first: pull, then push to the front.
    await User.updateOne({ _id: req.user.id }, { $pull: { savedSpots: req.params.spotId } })
    await User.updateOne({ _id: req.user.id }, { $push: { savedSpots: { $each: [req.params.spotId], $position: 0, $slice: 200 } } })
    res.json({ saved: true })
  } catch (err) {
    next(err)
  }
})

// DELETE /api/users/me/saved/:spotId — unsave
router.delete('/me/saved/:spotId', async (req, res, next) => {
  try {
    if (mongoose.isValidObjectId(req.params.spotId)) await User.updateOne({ _id: req.user.id }, { $pull: { savedSpots: req.params.spotId } })
    res.json({ saved: false })
  } catch (err) {
    next(err)
  }
})

export default router
