import { api } from './api.js'

/** Bookings I made as a driver (with gate codes and the space's address). */
export const fetchMyBookings = () => api('/bookings/me').then((r) => r.bookings)
/** Cancel an upcoming booking; the response says whether it was refunded. */
export const cancelBooking = (id) => api(`/bookings/${encodeURIComponent(id)}/cancel`, { method: 'POST' }).then((r) => r.booking)
/** Remove a finished or cancelled booking from My bookings. */
export const removeBooking = (id) => api(`/bookings/${encodeURIComponent(id)}`, { method: 'DELETE' })
/** Bookings drivers made on my spaces (for earnings). */
export const fetchHostBookings = () => api('/bookings/hosting').then((r) => r.bookings)

/** Which tab a booking belongs in, by its status and the clock. */
export function bookingPhase(b, now = Date.now()) {
  if (b.status === 'cancelled') return 'past'
  const start = new Date(b.start).getTime()
  const end = new Date(b.end).getTime()
  if (b.status === 'completed' || end <= now) return 'past'
  if (b.status === 'active' || start <= now) return 'active'
  return 'upcoming'
}

const sameMonth = (date, now = new Date()) => {
  const d = new Date(date)
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

/** What I paid this month (price + booking fee), cancelled bookings excluded. */
export const spentThisMonth = (bookings) =>
  bookings.filter((b) => b.status !== 'cancelled' && sameMonth(b.start)).reduce((sum, b) => sum + b.amount + (b.driverFee ?? 0), 0)

/** What my spaces earned this month after commission: parking that has happened or is happening now. */
export const earnedThisMonth = (bookings) =>
  bookings.filter((b) => b.status !== 'cancelled' && bookingPhase(b) !== 'upcoming' && sameMonth(b.start)).reduce((sum, b) => sum + b.hostEarning, 0)

const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })

const time = (d) => timeFmt.format(new Date(d)).replace(/\b(am|pm)\b/, (m) => m.toUpperCase())
/** "Fri, 4 Dec" — the day the booking starts. */
export const bookingDay = (b) => dayFmt.format(new Date(b.start))
/** "10:00 AM – 1:00 PM", or "10:00 AM – Sat, 5 Dec, 1:00 PM" when it ends on a later day. */
export function bookingTimes(b) {
  const endDay = dayFmt.format(new Date(b.end))
  return `${time(b.start)} – ${endDay === bookingDay(b) ? '' : `${endDay}, `}${time(b.end)}`
}
/** "Fri, 4 Dec · 10:00 AM – 1:00 PM" */
export const bookingWhen = (b) => `${bookingDay(b)} · ${bookingTimes(b)}`
