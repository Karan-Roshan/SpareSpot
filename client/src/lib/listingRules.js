// Pure rules for the listing flow: when each step is complete, price checks, titles.
// Kept free of React so they can be unit-tested and reused by the server later.
import { DAYS } from './listingOptions.js'
import { suggestPrices } from './pricing.js'
import { SPACE_TYPES } from './spaceTypes.js'

export const todayIso = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Step 1 — your space
export const isSpaceComplete = (d) =>
  (d.pinStatus === 'valid' || d.pinStatus === 'unverified') && !!d.spaceType && d.count >= 1

// Step 2 — vehicle & EV
export const isVehicleComplete = (d) =>
  ((d.count ?? 1) === 1 || d.sameSize != null) &&
  !!d.vehicleSize &&
  d.covered != null &&
  d.wellLit != null &&
  d.cctv != null &&
  d.evCharger != null &&
  (!d.evCharger || d.evShare != null)

// Step 3 — availability (same-day windows only for now; overnight isn't supported yet)
export const validDay = (day) => !day?.on || day.start < day.end
export const customScheduleOk = (custom) => !!custom && DAYS.some((d) => custom[d.id]?.on) && DAYS.every((d) => validDay(custom[d.id]))
export const isAvailabilityComplete = (d) =>
  !!d.bookingType &&
  !!d.availability?.schedule &&
  (d.availability.schedule !== 'custom' || customScheduleOk(d.availability.custom)) &&
  d.multiEntry != null

// Step 4 — pricing
/** Hourly must not exceed daily, and daily must not exceed monthly. */
export function priceErrors(prices, fields) {
  const errs = {}
  for (const f of fields) {
    const v = Number(prices?.[f])
    if (!v || v < 1) errs[f] = 'Enter a price of at least ₹1'
    else if (v > 100000) errs[f] = 'That price looks too high'
  }
  if (!errs.hour && !errs.day && fields.includes('hour') && fields.includes('day') && Number(prices.hour) > Number(prices.day))
    errs.day = 'Daily price should be at least the hourly price'
  if (!errs.day && !errs.month && fields.includes('day') && fields.includes('month') && Number(prices.day) > Number(prices.month))
    errs.month = 'Monthly price should be at least the daily price'
  return errs
}
export const effectivePrices = (d) => (d.pricingMode === 'manual' ? d.prices : suggestPrices(d))
export const priceFieldsFor = (bookingType) =>
  bookingType === 'monthly' ? ['month'] : bookingType === 'standard' ? ['hour', 'day'] : ['hour', 'day', 'month']
export const isPricingComplete = (d) =>
  !!d.pricingMode && Object.keys(priceErrors(effectivePrices(d), priceFieldsFor(d.bookingType))).length === 0 && !!d.cancellation

// Step 5 — location & photos
export const DESCRIPTION_MIN = 30
export const DESCRIPTION_MAX = 600
export const MAX_NEARBY = 5
export const isLocationComplete = (d) =>
  !!d.address?.line1?.trim() &&
  !!d.address?.street?.trim() &&
  !!d.coords &&
  !!d.accessMethod &&
  (d.description?.trim().length ?? 0) >= DESCRIPTION_MIN &&
  d.permission === true

// Step 6 — review
export const isReviewComplete = (d) => d.goLive === 'asap' || (d.goLive === 'date' && !!d.goLiveDate && d.goLiveDate >= todayIso())

/** Short title used on cards: "Apartment / society parking · HSR Layout". */
export const listingTitle = (d) => [SPACE_TYPES.find((t) => t.id === d.spaceType)?.label, d.location?.area].filter(Boolean).join(' · ')
