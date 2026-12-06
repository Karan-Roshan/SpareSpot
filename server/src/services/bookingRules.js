// Pure booking rules — no database access, so they are easy to unit test.
import { randomInt } from 'node:crypto'

export const HOST_COMMISSION_RATE = 0.15
export const DRIVER_FEE = 10
export const MIN_BOOKING_MINUTES = 30
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

// Hours before the start that each cancellation policy allows a free cancellation (null: never refunded).
export const FREE_CANCEL_HOURS = { flexible: 1, moderate: 24, strict: null }

/** Would cancelling now give a full refund? Same rule for the Cancel button and the support assistant. */
export function refundOnCancel(policy, start, now = new Date()) {
  const hours = FREE_CANCEL_HOURS[policy ?? 'flexible']
  return hours != null && new Date(start) - now >= hours * 3_600_000
}

/** Half-open intervals [aStart, aEnd) and [bStart, bEnd) overlap. Back-to-back bookings are allowed. */
export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd
}

/** Date → IST calendar parts. All availability rules are stored in IST. */
export function toIst(date) {
  const d = new Date(date.getTime() + IST_OFFSET_MS)
  return {
    dateStr: d.toISOString().slice(0, 10),
    day: d.getUTCDay(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
  }
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Returns null if the spot is open for the whole of [start, end), otherwise a reason string.
 * `availability` is { windows: [{ day: 0-6 (Sun=0, IST), start: 'HH:MM', end: 'HH:MM' | '24:00' }], blockedDates?: ['YYYY-MM-DD'] }.
 * A booking may run past midnight (e.g. 10:30 PM – 1:30 AM) when the spot is open until 24:00 and again from 00:00
 * the next day: the booking is split into one piece per IST day, and every piece must fit inside that day's hours.
 */
export function checkAvailability(availability, start, end) {
  if (!(start instanceof Date) || !(end instanceof Date) || isNaN(start) || isNaN(end)) return 'Invalid start or end time'
  if (end <= start) return 'End time must be after start time'
  if ((end - start) / 60000 < MIN_BOOKING_MINUTES) return `Bookings must be at least ${MIN_BOOKING_MINUTES} minutes`
  if (!availability?.windows?.length) return 'This spot has no availability set'

  let cursor = start
  while (cursor < end) {
    const s = toIst(cursor)
    const midnight = new Date((Math.floor((cursor.getTime() + IST_OFFSET_MS) / DAY_MS) + 1) * DAY_MS - IST_OFFSET_MS) // next IST midnight
    const pieceEnd = end < midnight ? end : midnight
    const from = s.minutes
    const to = from + (pieceEnd - cursor) / 60000 // up to 1440 = midnight
    if (availability.blockedDates?.includes(s.dateStr)) return 'The host has blocked this date'
    const today = availability.windows.filter((w) => w.day === s.day)
    if (!today.length) return `The spot is closed on ${DAY_NAMES[s.day]}`
    const fits = today.some((w) => from >= toMinutes(w.start) && to <= toMinutes(w.end))
    if (!fits) return `The spot is only open ${today.map((w) => `${w.start}–${w.end}`).join(', ')} on ${DAY_NAMES[s.day]}`
    cursor = pieceEnd
    if (pieceEnd - start > 31 * DAY_MS) break // long stays: the weekly pattern repeats, no need to check further
  }
  return null
}

const DAY_INDEX = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }

/** Turns the listing flow's schedule choice into per-day windows. */
export function scheduleToWindows(schedule, custom) {
  if (schedule === 'always') return [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: '00:00', end: '24:00' }))
  if (schedule === 'working') return [1, 2, 3, 4, 5].map((day) => ({ day, start: '09:00', end: '19:00' }))
  return Object.entries(custom ?? {})
    .filter(([, d]) => d?.on)
    .map(([id, d]) => ({ day: DAY_INDEX[id], start: d.start, end: d.end }))
    .sort((a, b) => a.day - b.day)
}

/**
 * Price a slot: the hourly rate × hours (rounded up to the hour), exactly as the website shows it.
 * With `months`, a monthly booking instead: the monthly rate × months.
 */
export function priceBooking(spot, start, end, commissionRate = HOST_COMMISSION_RATE, { months } = {}) {
  let amount
  if (months) {
    if (!spot.pricePerMonth) throw new Error('This space doesn’t take monthly bookings')
    amount = spot.pricePerMonth * months
  } else {
    if (!spot.pricePerHour) throw new Error('This space only takes monthly bookings')
    amount = Math.ceil((end - start) / 3_600_000) * spot.pricePerHour
  }
  const commission = Math.round(amount * commissionRate * 100) / 100
  return {
    amount,
    commission,
    hostEarning: Math.round((amount - commission) * 100) / 100,
    driverFee: DRIVER_FEE,
    total: amount + DRIVER_FEE,
  }
}

/** 4-digit gate code. */
export const generateOtp = () => String(randomInt(0, 10_000)).padStart(4, '0')
