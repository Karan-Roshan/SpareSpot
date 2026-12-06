// The website's AI features. Both go through the SpareSpot server (server/src/routes/ai.js),
// which talks to the AI (Google Gemini): the browser never holds AI credentials.
import { api } from './api.js'

// The driver's local time as "YYYY-MM-DDTHH:mm" (same format as the search form), so "tomorrow 6pm" means their clock.
const localNow = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

/**
 * AI feature 1: turns "covered parking near Saket tomorrow 6–9pm under ₹80" into a search:
 * { place, type: 'hourly', from, until } or { place, type: 'monthly', start, months },
 * plus filters { vehicle, maxPrice, covered, evCharger, cctv } and a one-line summary.
 */
export const parseSearch = (text, signal) => api('/ai/parse-search', { method: 'POST', body: { text, now: localNow() }, signal }).then((r) => r.search)

/**
 * AI feature 2: market-based prices for a listing draft.
 * -> { prices: { hour, day, month }, headline, reasons[], confidence, basedOn: { count, samePincode, area }, market }
 */
export const suggestPricing = (draft, signal) =>
  api('/ai/price-suggestion', {
    method: 'POST',
    signal,
    body: {
      pincode: draft.pincode,
      location: draft.location ?? null,
      spaceType: draft.spaceType,
      vehicleSize: draft.vehicleSize,
      count: draft.count ?? 1,
      covered: !!draft.covered,
      evCharger: !!draft.evCharger,
      evShare: draft.evShare ?? null,
      wellLit: draft.wellLit ?? null,
      cctv: draft.cctv ?? null,
      bookingType: draft.bookingType,
      schedule: draft.availability?.schedule ?? null,
    },
  })

/**
 * AI feature 3: listing writer. kind 'description' (public description) or 'entry' (entry instructions for drivers).
 * With `text`, returns a friendlier, clearer version of it; with no text, writes a first draft from the listing details.
 * The exact address is never sent.
 * -> { description, improvements[], mode: 'improved' | 'written' }
 */
export const writeDescription = (draft, text, signal, kind = 'description') =>
  api('/ai/listing-description', {
    method: 'POST',
    signal,
    body: {
      kind,
      text: text ?? '',
      location: draft.location ? { area: draft.location.area, district: draft.location.district } : null,
      spaceType: draft.spaceType ?? null,
      count: draft.count ?? null,
      vehicleSize: draft.vehicleSize ?? null,
      covered: draft.covered ?? null,
      wellLit: draft.wellLit ?? null,
      cctv: draft.cctv ?? null,
      evCharger: draft.evCharger ?? null,
      evShare: draft.evShare ?? null,
      accessMethod: draft.accessMethod ?? null,
      schedule: draft.availability?.schedule ?? null,
      bookingType: draft.bookingType ?? null,
      nearby: draft.nearby ?? [],
    },
  })

/**
 * AI feature 4: support assistant. Send the chat so far ({ role: 'user' | 'assistant', content }).
 * The server answers from this driver's own bookings. -> { reply, link }
 */
export const askSupport = (messages, signal) => api('/ai/support', { method: 'POST', body: { messages }, signal })

// ---- Search filters from an AI search, carried in the /search address so Back and refresh keep them ----

/** Search-page address params for the AI's filters. */
export function filtersToParams(filters, summary) {
  const p = {}
  if (filters?.vehicle) p.vehicle = filters.vehicle
  if (filters?.maxPrice) p.maxPrice = String(filters.maxPrice)
  if (filters?.covered) p.covered = '1'
  if (filters?.evCharger) p.ev = '1'
  if (filters?.cctv) p.cctv = '1'
  if (summary) p.ai = summary
  return p
}

export const FILTER_KEYS = ['vehicle', 'maxPrice', 'covered', 'ev', 'cctv', 'ai']

/** The AI filters in a /search address, or null when there are none. */
export function filtersFromParams(params) {
  const f = {
    vehicle: ['car', 'bike'].includes(params.get('vehicle')) ? params.get('vehicle') : null,
    maxPrice: Number(params.get('maxPrice')) > 0 ? Number(params.get('maxPrice')) : null,
    covered: params.get('covered') === '1',
    evCharger: params.get('ev') === '1',
    cctv: params.get('cctv') === '1',
  }
  const any = f.vehicle || f.maxPrice || f.covered || f.evCharger || f.cctv
  return any || params.get('ai') ? { ...f, summary: params.get('ai') } : null
}

/** Does a space match the AI filters? Price is per hour for hourly searches, per month for monthly ones. */
export function matchesFilters(spot, f, monthly) {
  if (!f) return true
  if (f.vehicle && spot.type !== f.vehicle) return false
  if (f.covered && !spot.covered) return false
  if (f.evCharger && !spot.evShare) return false
  if (f.cctv && !spot.cctv) return false
  if (f.maxPrice) {
    const price = monthly ? spot.pricePerMonth : spot.pricePerHour
    if (!price || price > f.maxPrice) return false
  }
  return true
}

/** Short labels for the filter chips, e.g. ["Covered", "Under ₹80/hr"]. */
export function filterLabels(f, monthly) {
  if (!f) return []
  return [
    f.vehicle === 'bike' ? 'Bike' : f.vehicle === 'car' ? 'Car' : null,
    f.covered ? 'Covered' : null,
    f.evCharger ? 'EV charging' : null,
    f.cctv ? 'CCTV' : null,
    f.maxPrice ? `Under ₹${f.maxPrice.toLocaleString('en-IN')}${monthly ? '/mo' : '/hr'}` : null,
  ].filter(Boolean)
}
