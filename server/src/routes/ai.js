// AI endpoints. Signed-in users only, with a per-user limit (see services/ai.js) to protect the AI bill.
import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.js'
import { aiRateLimit } from '../services/ai.js'
import { DescriptionRequest, writeDescription } from '../services/aiDescription.js'
import { PricingRequest, suggestPricing } from '../services/aiPricing.js'
import { isLocalTime, parseSearch } from '../services/aiSearch.js'
import { ChatRequest, answerSupport } from '../services/aiSupport.js'

const router = Router()
router.use(requireAuth, aiRateLimit)

const SearchRequest = z.object({
  text: z.string().trim().min(3, 'Tell us a little more about the parking you need').max(300, 'Please keep it under 300 characters'),
  now: z.string().refine(isLocalTime, 'now must be local time as YYYY-MM-DDTHH:mm'),
})

// POST /api/ai/parse-search { text, now }
// -> { search: { place, type, from, until | start, months, filters: { vehicle, maxPrice, covered, evCharger, cctv }, summary } }
router.post('/parse-search', async (req, res, next) => {
  try {
    const body = SearchRequest.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: body.error.issues[0].message })
    res.json({ search: await parseSearch(body.data.text, body.data.now) })
  } catch (err) {
    next(err)
  }
})

// POST /api/ai/price-suggestion { pincode, location, spaceType, vehicleSize, ... }
// -> { prices: { hour, day, month }, headline, reasons, confidence, basedOn, market }
router.post('/price-suggestion', async (req, res, next) => {
  try {
    const body = PricingRequest.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: 'Finish the earlier steps (PIN code, space type and vehicle) first' })
    res.json(await suggestPricing(body.data, req.user.id))
  } catch (err) {
    next(err)
  }
})

// POST /api/ai/listing-description { kind: 'description' | 'entry', text, location, spaceType, ... }
// kind 'description': the public listing description; kind 'entry': the entry instructions drivers get after booking.
// With text: a friendlier, clearer version of the host's own text. Without: a first draft from the details.
// -> { description, improvements[], mode: 'improved' | 'written' }
router.post('/listing-description', async (req, res, next) => {
  try {
    const body = DescriptionRequest.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: 'Some listing details are not valid. Check the earlier steps.' })
    res.json(await writeDescription(body.data))
  } catch (err) {
    next(err)
  }
})

// POST /api/ai/support { messages: [{ role: 'user' | 'assistant', content }] }
// The support assistant. It answers from the signed-in driver's own bookings only.
// -> { reply, link }
router.post('/support', async (req, res, next) => {
  try {
    const body = ChatRequest.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: 'Messages must be 1–1000 characters' })
    res.json(await answerSupport(req.user.id, body.data.messages))
  } catch (err) {
    next(err)
  }
})

export default router
