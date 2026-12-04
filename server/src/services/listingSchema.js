// Validates a "Rent out my space" submission and turns it into a Spot document.
// Mirrors the website's rules (client/src/lib/listingRules.js) — the server must not trust the browser.
import { z } from 'zod'
import { scheduleToWindows } from './bookingRules.js'

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const DAY_IDS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
const MAX_PHOTO_CHARS = 2_000_000 // ~1.5 MB per photo once decoded
const text = (max) => z.string().trim().max(max)
const price = z.coerce.number().int().min(1).max(100000)

export const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10)

/**
 * Spots drivers can see and book: switched on by the host and past their go-live date (IST).
 * Listings go live as soon as they are published; there is no review step.
 */
export const liveSpotFilter = () => ({
  isListed: true,
  status: 'approved',
  $or: [{ goLiveDate: null }, { goLiveDate: { $lte: todayIst() } }],
})

const day = z.object({ on: z.boolean(), start: z.string().regex(HHMM), end: z.string().regex(HHMM) })

export const listingSchema = z
  .object({
    // Step 1
    pincode: z.string().regex(/^[1-9]\d{5}$/, 'Invalid PIN code'),
    pinStatus: z.enum(['valid', 'unverified']),
    location: z.object({ area: text(100), district: text(100), state: text(100) }).nullish(),
    spaceType: z.enum(['society', 'basement', 'driveway', 'garage', 'office', 'plot', 'shop']),
    count: z.coerce.number().int().min(1).max(99),
    // Step 2
    sameSize: z.boolean().nullish(),
    vehicleSize: z.enum(['bike', 'hatchback', 'sedan', 'suv', 'van']),
    covered: z.boolean(),
    evCharger: z.boolean(),
    evShare: z.boolean().nullish(),
    wellLit: z.boolean().nullish(),
    cctv: z.boolean().nullish(),
    // Step 3
    bookingType: z.enum(['all', 'standard', 'monthly']),
    availability: z.object({
      schedule: z.enum(['always', 'working', 'custom']),
      custom: z.partialRecord(z.enum(DAY_IDS), day).optional(),
    }),
    multiEntry: z.boolean({ message: 'Say whether drivers can come and go' }),
    // Step 4 (prices already resolved by the website: suggested or manual)
    pricingMode: z.enum(['suggested', 'manual']),
    prices: z.object({ hour: price.optional(), day: price.optional(), month: price.optional() }),
    cancellation: z.enum(['flexible', 'moderate', 'strict'], { message: 'Choose a cancellation policy' }),
    // Step 5
    address: z.object({
      line1: text(120).min(1, 'Flat / house no. is required'),
      building: text(120).optional(),
      street: text(120).min(1, 'Street and area is required'),
      landmark: text(120).optional(),
      spotNumber: text(40).optional(),
    }),
    // Roughly India's bounding box
    coords: z.object({
      lat: z.number().min(6, 'The map pin must be in India').max(38, 'The map pin must be in India'),
      lng: z.number().min(68, 'The map pin must be in India').max(98, 'The map pin must be in India'),
    }),
    accessMethod: z.enum(['guard', 'open', 'key', 'rfid']),
    accessNotes: text(500).optional(),
    description: text(600).min(30, 'Describe your space in at least 30 characters'),
    nearby: z.array(text(60).min(1)).max(5).default([]),
    photos: z.array(z.string().max(MAX_PHOTO_CHARS).regex(PHOTO, 'Invalid photo')).max(6).default([]),
    permission: z.literal(true, { message: 'You must confirm you have permission to rent out this space' }),
    // Step 6
    goLive: z.enum(['asap', 'date']),
    goLiveDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullish(),
    title: text(200).optional(),
  })
  .superRefine((d, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path, message })
    if (d.count > 1 && d.sameSize == null) issue(['sameSize'], 'Say whether the spaces are the same size')
    if (d.evCharger && d.evShare == null) issue(['evShare'], 'Say whether you will share the EV charger')
    if (d.availability.schedule === 'custom') {
      const days = Object.values(d.availability.custom ?? {})
      if (!days.some((x) => x.on)) issue(['availability'], 'Choose at least one day')
      if (days.some((x) => x.on && x.start >= x.end)) issue(['availability'], 'End time must be after start time')
    }
    const need = d.bookingType === 'monthly' ? ['month'] : d.bookingType === 'standard' ? ['hour', 'day'] : ['hour', 'day', 'month']
    for (const f of need) if (!d.prices[f]) issue(['prices', f], `A ${f}ly price is required`)
    if (d.prices.hour && d.prices.day && d.prices.hour > d.prices.day) issue(['prices', 'day'], 'Daily price should be at least the hourly price')
    if (d.prices.day && d.prices.month && d.prices.day > d.prices.month) issue(['prices', 'month'], 'Monthly price should be at least the daily price')
    if (d.goLive === 'date' && (!d.goLiveDate || d.goLiveDate < todayIst())) issue(['goLiveDate'], 'Pick today or a later date')
  })

const SPACE_LABELS = {
  society: 'Apartment / Society Parking',
  basement: 'Basement Or Stilt Parking',
  driveway: 'House Driveway',
  garage: 'Private Garage',
  office: 'Office / Commercial Parking',
  plot: 'Open Plot / Private Lot',
  shop: 'Shop Or Business Frontage',
}

/** Validated listing → Spot document fields. */
export function toSpot(d, hostId) {
  const usesHourly = d.bookingType !== 'monthly'
  const usesMonthly = d.bookingType !== 'standard'
  return {
    hostId,
    title: [SPACE_LABELS[d.spaceType], d.location?.area].filter(Boolean).join(' · '),
    pincode: d.pincode,
    pincodeVerified: d.pinStatus === 'valid',
    area: d.location?.area,
    district: d.location?.district,
    state: d.location?.state,
    spaceType: d.spaceType,
    count: d.count,
    sameSize: d.count > 1 ? d.sameSize : undefined,
    vehicleSize: d.vehicleSize,
    type: d.vehicleSize === 'bike' ? 'bike' : 'car',
    covered: d.covered,
    evCharger: d.evCharger,
    evShare: d.evCharger ? !!d.evShare : false,
    wellLit: !!d.wellLit,
    cctv: !!d.cctv,
    bookingType: d.bookingType,
    multiEntry: d.multiEntry,
    cancellation: d.cancellation,
    availability: { schedule: d.availability.schedule, windows: scheduleToWindows(d.availability.schedule, d.availability.custom) },
    pricingMode: d.pricingMode,
    pricePerHour: usesHourly ? d.prices.hour : undefined,
    pricePerDay: usesHourly ? d.prices.day : undefined,
    pricePerMonth: usesMonthly ? d.prices.month : undefined,
    address: d.address,
    location: { type: 'Point', coordinates: [d.coords.lng, d.coords.lat] },
    accessMethod: d.accessMethod,
    accessNotes: d.accessNotes,
    description: d.description,
    nearby: d.nearby,
    photos: d.photos,
    permissionConfirmed: true,
    goLive: d.goLive,
    goLiveDate: d.goLive === 'date' ? d.goLiveDate : undefined,
    // Live straight away (from goLiveDate if the host chose one); no review step.
    status: 'approved',
    isListed: true,
  }
}

/** Spot → the card shape the dashboard shows (cover photo only, to keep it light). */
export function toListingCard(spot) {
  return {
    id: String(spot._id),
    title: spot.title,
    count: spot.count,
    pincode: spot.pincode,
    status: spot.status,
    isListed: spot.isListed,
    prices: { hour: spot.pricePerHour, day: spot.pricePerDay, month: spot.pricePerMonth },
    cover: spot.photos?.[0] ?? null,
    rating: spot.rating ?? null,
    reviewCount: spot.reviewCount ?? 0,
    createdAt: spot.createdAt,
    // The host's own spaces, so the exact pin and address are fine to send (My spaces map).
    location: spot.location?.coordinates ? { lng: spot.location.coordinates[0], lat: spot.location.coordinates[1] } : null,
    address: [spot.address?.spotNumber, spot.address?.building, spot.address?.line1, spot.address?.street, spot.area]
      .map((part) => part?.trim())
      // Skip a part already said by an earlier one ("Sector C, Vasant Kunj" then the area "Vasant Kunj").
      .filter((part, i, all) => part && !all.slice(0, i).some((p) => p?.toLowerCase().includes(part.toLowerCase())))
      .join(', '),
    landmark: spot.address?.landmark ?? '',
    spaceType: spot.spaceType,
    vehicleSize: spot.vehicleSize,
    bookingType: spot.bookingType,
    accessMethod: spot.accessMethod,
    features: { covered: !!spot.covered, evCharger: !!spot.evCharger, cctv: !!spot.cctv, wellLit: !!spot.wellLit },
    // Same names as the search results, so the My spaces map can use the same cards.
    area: spot.area ?? '',
    district: spot.district ?? '',
    state: spot.state ?? '',
    type: spot.type,
    evShare: !!spot.evShare,
    multiEntry: spot.multiEntry,
    availability: { windows: spot.availability?.windows ?? [] },
  }
}
