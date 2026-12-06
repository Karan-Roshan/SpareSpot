// AI feature 2: smart pricing for hosts.
// Looks at live listings near the host's space (same PIN code first, then the same district),
// then asks the AI to suggest prices from that market data and explain them in plain words.
import { z } from 'zod/v4'
import { Spot } from '../models/index.js'
import { askAI } from './ai.js'
import { liveSpotFilter } from './listingSchema.js'

// The rule-of-thumb starting prices, the same as the website's (client/src/lib/pricing.js).
// Used as the anchor when there is little market data, and to keep the AI's numbers in a sane range.
const BASE = {
  society: { hour: 25, day: 150, month: 2500 },
  basement: { hour: 30, day: 180, month: 3000 },
  driveway: { hour: 20, day: 120, month: 2000 },
  garage: { hour: 30, day: 200, month: 3200 },
  office: { hour: 30, day: 180, month: 2800 },
  plot: { hour: 20, day: 100, month: 1800 },
  shop: { hour: 25, day: 150, month: 2400 },
}
const SIZE_FACTOR = { bike: 0.4, hatchback: 1, sedan: 1.1, suv: 1.25, van: 1.4 }
const STEP = { hour: 5, day: 10, month: 100 }
const roundTo = (n, step) => Math.max(step, Math.round(n / step) * step)
const ceilTo = (n, step) => Math.ceil(n / step) * step

export function baselinePrices({ spaceType, vehicleSize, covered, evShare }) {
  const base = BASE[spaceType] ?? BASE.society
  let f = SIZE_FACTOR[vehicleSize] ?? 1
  if (covered) f *= 1.1
  if (evShare) f *= 1.15
  return { hour: roundTo(base.hour * f, 5), day: roundTo(base.day * f, 10), month: roundTo(base.month * f, 100) }
}

export const priceFieldsFor = (bookingType) => (bookingType === 'monthly' ? ['month'] : bookingType === 'standard' ? ['hour', 'day'] : ['hour', 'day', 'month'])

/** The host's space, as sent from the "Rent out my space" pricing step. */
export const PricingRequest = z.object({
  pincode: z.string().regex(/^[1-9]\d{5}$/),
  location: z.object({ area: z.string().max(100).nullish(), district: z.string().max(100).nullish(), state: z.string().max(100).nullish() }).nullish(),
  spaceType: z.enum(['society', 'basement', 'driveway', 'garage', 'office', 'plot', 'shop']),
  vehicleSize: z.enum(['bike', 'hatchback', 'sedan', 'suv', 'van']),
  count: z.coerce.number().int().min(1).max(99).default(1),
  covered: z.boolean().default(false),
  evCharger: z.boolean().default(false),
  evShare: z.boolean().nullish(),
  wellLit: z.boolean().nullish(),
  cctv: z.boolean().nullish(),
  bookingType: z.enum(['all', 'standard', 'monthly']),
  schedule: z.enum(['always', 'working', 'custom']).nullish(),
})

// What the AI must return.
const PriceAdvice = z.object({
  hour: z.number().nullable().describe('Suggested price per hour in rupees, or null if hourly is not offered.'),
  day: z.number().nullable().describe('Suggested price per day in rupees, or null if daily is not offered.'),
  month: z.number().nullable().describe('Suggested price per month in rupees, or null if monthly is not offered.'),
  headline: z.string().describe('One short sentence for the host, e.g. "Priced just under similar covered spaces in Dwarka to get booked faster."'),
  reasons: z.array(z.string()).describe('2 to 4 short reasons, each under 15 words, that refer to the market data or the space\'s features.'),
  confidence: z.enum(['low', 'medium', 'high']).describe('high with 8+ comparable spaces nearby, medium with 3–7, low with fewer.'),
})

const SYSTEM = `You are SpareSpot's pricing advisor. SpareSpot is a parking marketplace in India where hosts rent out spare parking spaces.
Suggest prices (in Indian rupees) that get the space booked often while paying the host fairly.
Rules:
- Base your answer on the comparable live listings you are given. Same-PIN-code listings matter most, then the same district.
- Adjust for the space's features: covered, CCTV, well-lit, EV charging shared with drivers, and vehicle size all justify a higher price; open plots and bike-only spaces a lower one.
- With few or no comparables, stay close to the rule-of-thumb starting prices you are given and say the data is thin.
- Prices must be whole rupees. Hourly ≤ daily ≤ monthly. Only price the booking types the host offers; set the others to null.
- Reasons must be specific and honest; do not mention data you were not given.`

/** Live listings near the host: same PIN code first, then the same district. Excludes the host's own spaces. */
async function findComparables(space, hostId) {
  const district = space.location?.district?.trim()
  const spots = await Spot.find({
    ...liveSpotFilter(),
    hostId: { $ne: hostId },
    $and: [{ $or: [{ pincode: space.pincode }, ...(district ? [{ district }] : [])] }],
  })
    .select('pincode area district spaceType vehicleSize covered evShare cctv wellLit pricePerHour pricePerDay pricePerMonth rating')
    .limit(60)
    .lean()
  // Same PIN code first, then same space type, so the most similar ones are sent to the AI.
  const score = (s) => (s.pincode === space.pincode ? 2 : 0) + (s.spaceType === space.spaceType ? 1 : 0)
  return spots.sort((a, b) => score(b) - score(a))
}

const median = (values) => {
  const v = values.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b)
  if (!v.length) return null
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2)
}

/** Typical prices in a set of listings, e.g. { count: 9, hour: 30, day: 180, month: 2800 }. */
export function marketStats(spots) {
  return {
    count: spots.length,
    hour: median(spots.map((s) => s.pricePerHour)),
    day: median(spots.map((s) => s.pricePerDay)),
    month: median(spots.map((s) => s.pricePerMonth)),
  }
}

export async function suggestPricing(space, hostId) {
  const fields = priceFieldsFor(space.bookingType)
  const baseline = baselinePrices(space)
  const comps = await findComparables(space, hostId)
  const samePin = comps.filter((s) => s.pincode === space.pincode)
  const sameType = comps.filter((s) => s.spaceType === space.spaceType)
  const market = { all: marketStats(comps), samePincode: marketStats(samePin), sameSpaceType: marketStats(sameType) }

  const where = [space.location?.area, space.location?.district, space.location?.state].filter(Boolean).join(', ')
  const prompt = JSON.stringify(
    {
      hostSpace: {
        where: `${where || 'Unknown area'} (PIN ${space.pincode})`,
        spaceType: space.spaceType,
        vehicleSize: space.vehicleSize,
        spaces: space.count,
        covered: space.covered,
        cctv: !!space.cctv,
        wellLit: !!space.wellLit,
        evChargingForDrivers: !!(space.evCharger && space.evShare),
        openingHours: space.schedule ?? 'unknown',
        priceTheseBookingTypes: fields,
      },
      ruleOfThumbStartingPrices: pick(baseline, fields),
      marketMedians: market,
      // The 20 most similar listings, compact.
      comparableListings: comps.slice(0, 20).map((s) => ({
        samePincode: s.pincode === space.pincode,
        area: s.area,
        type: s.spaceType,
        vehicle: s.vehicleSize,
        covered: !!s.covered,
        cctv: !!s.cctv,
        ev: !!s.evShare,
        hour: s.pricePerHour ?? null,
        day: s.pricePerDay ?? null,
        month: s.pricePerMonth ?? null,
        rating: s.rating ?? null,
      })),
    },
    null,
    1,
  )

  const advice = await askAI({ system: SYSTEM, prompt, schema: PriceAdvice })
  return {
    prices: cleanPrices(advice, baseline, fields),
    headline: advice.headline?.trim().slice(0, 200) ?? '',
    reasons: (advice.reasons ?? []).map((r) => r.trim().slice(0, 140)).filter(Boolean).slice(0, 4),
    confidence: ['low', 'medium', 'high'].includes(advice.confidence) ? advice.confidence : 'low',
    basedOn: { count: comps.length, samePincode: samePin.length, area: space.location?.district || space.location?.area || `PIN ${space.pincode}` },
    market: pick(market.all, fields),
  }
}

const pick = (obj, fields) => Object.fromEntries(fields.map((f) => [f, obj[f] ?? null]))

/**
 * Never trust model output blindly. Keeps only the booking types the host offers, rounds like the website does,
 * keeps each price within 0.4×–2.5× of the rule-of-thumb price, and makes sure hourly ≤ daily ≤ monthly.
 * Pure (no AI call), so it is unit-tested in test/aiPricing.test.js.
 */
export function cleanPrices(advice, baseline, fields) {
  const out = {}
  for (const f of fields) {
    const v = Number(advice[f])
    const raw = Number.isFinite(v) && v > 0 ? v : baseline[f]
    out[f] = roundTo(Math.min(Math.max(raw, baseline[f] * 0.4), baseline[f] * 2.5), STEP[f])
  }
  if (out.hour != null && out.day != null && out.day < out.hour) out.day = ceilTo(out.hour, STEP.day)
  if (out.day != null && out.month != null && out.month < out.day) out.month = ceilTo(out.day, STEP.month)
  return out
}
