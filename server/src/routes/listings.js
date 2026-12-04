import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { ListingDraft, Spot } from '../models/index.js'
import { listingSchema, toListingCard, toSpot } from '../services/listingSchema.js'

const router = Router()
router.use(requireAuth)

// GET /api/listings/draft — the unfinished listing, if any
router.get('/draft', async (req, res, next) => {
  try {
    const draft = await ListingDraft.findOne({ userId: req.user.id }).lean()
    res.json({ draft: draft?.data ?? null })
  } catch (err) {
    next(err)
  }
})

// PUT /api/listings/draft { data } — autosave
router.put('/draft', async (req, res, next) => {
  try {
    const data = req.body?.data
    if (!data || typeof data !== 'object' || Array.isArray(data)) return res.status(400).json({ error: 'Send the draft as { data: {...} }' })
    await ListingDraft.findOneAndUpdate({ userId: req.user.id }, { data }, { upsert: true })
    res.json({ saved: true })
  } catch (err) {
    next(err)
  }
})

// DELETE /api/listings/draft
router.delete('/draft', async (req, res, next) => {
  try {
    await ListingDraft.deleteOne({ userId: req.user.id })
    res.json({ deleted: true })
  } catch (err) {
    next(err)
  }
})

// GET /api/listings/mine — the host's submitted spaces (cover photo only)
router.get('/mine', async (req, res, next) => {
  try {
    const spots = await Spot.find({ hostId: req.user.id }, { photos: { $slice: 1 } }).sort({ createdAt: -1 }).lean()
    res.json({ listings: spots.map(toListingCard) })
  } catch (err) {
    next(err)
  }
})

// POST /api/listings — publish a finished listing (live on the map straight away, or from its go-live date)
router.post('/', async (req, res, next) => {
  try {
    const parsed = listingSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ error: issue.message, field: issue.path.join('.') })
    }
    const spot = await Spot.create(toSpot(parsed.data, req.user.id))
    await ListingDraft.deleteOne({ userId: req.user.id })
    res.status(201).json({ listing: toListingCard(spot) })
  } catch (err) {
    next(err)
  }
})

export default router
