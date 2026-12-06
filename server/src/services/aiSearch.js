// AI feature 1: natural-language parking search.
// "covered parking near Saket tomorrow 6 to 9pm under ₹80" -> the place, times and filters the Find parking page uses.
import { z } from 'zod/v4'
import { askAI } from './ai.js'

// Times are wall-clock "YYYY-MM-DDTHH:mm" in the driver's own time zone, the same format as the search form,
// so no time-zone maths is needed anywhere: the browser sends its "now", the AI answers in that clock.
const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_OPTIONS = [1, 3, 6, 12]
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// What the AI must return. Every field is always present (null when the driver didn't say).
export const SearchIntent = z.object({
  place: z.string().nullable().describe('Where to park, as a place name a map can find, e.g. "Saket, New Delhi". Null if not mentioned.'),
  bookingType: z.enum(['hourly', 'monthly']).describe('monthly for monthly passes / long-term parking, else hourly.'),
  from: z.string().nullable().describe('Hourly start, local time "YYYY-MM-DDTHH:mm". Null if not mentioned.'),
  until: z.string().nullable().describe('Hourly end, local time "YYYY-MM-DDTHH:mm". Null if not mentioned.'),
  monthlyStart: z.string().nullable().describe('Monthly start date "YYYY-MM-DD". Null if not mentioned.'),
  months: z.number().nullable().describe('Monthly pass length: 1, 3, 6 or 12. Null if not mentioned.'),
  vehicle: z.enum(['car', 'bike']).nullable().describe('bike for bikes/scooters/two-wheelers, car for cars. Null if not mentioned.'),
  maxPrice: z.number().nullable().describe('Highest price in rupees: per hour for hourly, per month for monthly. Null if not mentioned.'),
  covered: z.boolean().describe('True only if the driver wants covered / shaded / indoor / basement parking.'),
  evCharger: z.boolean().describe('True only if the driver needs EV charging.'),
  cctv: z.boolean().describe('True only if the driver asks for CCTV / security cameras / a safe or secure spot.'),
  summary: z.string().describe('A short, friendly one-line restatement of the search, e.g. "Covered car parking near Saket, tomorrow 6–9 pm, under ₹80/hr".'),
})

const SYSTEM = `You turn a driver's request into a parking search for SpareSpot, a parking marketplace in India (mostly Delhi NCR).
Rules:
- Resolve relative times ("tonight", "tomorrow evening", "this Saturday", "next week") against the current local time you are given.
- Interpret times sensibly for India: "evening" ≈ 6 pm, "morning" ≈ 9 am, "night" ≈ 9 pm, "office hours" ≈ 9 am to 6 pm.
- If only a start is given for an hourly search, leave "until" null. If only a duration is given ("for 2 hours"), start at the next half hour.
- Never invent a place, price or feature the driver did not ask for.
- If the request is not about parking, still return your best reading and keep the summary honest.`

/** Asks the AI to read the search. `now` is the driver's local time, "YYYY-MM-DDTHH:mm". */
export async function parseSearch(text, now) {
  const weekday = DAYS[toDate(now).getUTCDay()]
  const intent = await askAI({
    system: SYSTEM,
    prompt: `Current local time: ${weekday} ${now}\n\nDriver's request: """${text}"""`,
    schema: SearchIntent,
  })
  return cleanSearch(intent, now)
}

// Local "YYYY-MM-DDTHH:mm" strings are handled as if they were UTC: only the clock matters, not the zone.
const toDate = (s) => new Date(`${s}:00Z`)
const addMinutes = (s, min) => new Date(toDate(s).getTime() + min * 60000).toISOString().slice(0, 16)
/** The next :00 or :30 after `now`, like the search form's default. */
function nextHalfHour(now) {
  const d = toDate(now)
  d.setUTCMinutes(d.getUTCMinutes() < 30 ? 30 : 60, 0, 0)
  return d.toISOString().slice(0, 16)
}
const validLocal = (s) => typeof s === 'string' && LOCAL.test(s) && !isNaN(toDate(s))

/**
 * Never trust model output blindly: fixes or drops anything the search page can't use.
 * Pure (no AI call), so it is unit-tested in test/aiSearch.test.js.
 */
export function cleanSearch(intent, now) {
  const place = intent.place?.trim().slice(0, 120) || null
  const maxPrice = Number.isFinite(intent.maxPrice) && intent.maxPrice > 0 && intent.maxPrice <= 100000 ? Math.round(intent.maxPrice) : null
  const filters = {
    vehicle: intent.vehicle === 'car' || intent.vehicle === 'bike' ? intent.vehicle : null,
    maxPrice,
    covered: intent.covered === true,
    evCharger: intent.evCharger === true,
    cctv: intent.cctv === true,
  }
  const summary = intent.summary?.trim().slice(0, 200) || null

  if (intent.bookingType === 'monthly') {
    const today = now.slice(0, 10)
    const start = typeof intent.monthlyStart === 'string' && DATE.test(intent.monthlyStart) && intent.monthlyStart >= today ? intent.monthlyStart : today
    // Round to the nearest length the search offers (1, 3, 6 or 12 months).
    const asked = Number(intent.months) || 1
    const months = MONTH_OPTIONS.reduce((best, m) => (Math.abs(m - asked) < Math.abs(best - asked) ? m : best), 1)
    return { place, type: 'monthly', start, months, filters, summary }
  }

  // Hourly: start in the future (else the next half hour), end after the start (else 3 hours later), at most 30 days.
  const earliest = nextHalfHour(now)
  const from = validLocal(intent.from) && intent.from >= now ? intent.from : earliest
  let until = validLocal(intent.until) && intent.until > from ? intent.until : addMinutes(from, 180)
  if (toDate(until) - toDate(from) > 30 * 24 * 3600000) until = addMinutes(from, 30 * 24 * 60)
  return { place, type: 'hourly', from, until, filters, summary }
}

export const isLocalTime = validLocal
