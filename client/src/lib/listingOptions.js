// Choices used across the listing flow, tuned for Indian vehicles and parking.

// Largest vehicle a space fits, smallest first. `space` is the room it needs in metres, including space to open the doors.
export const VEHICLE_SIZES = [
  { id: 'bike', label: 'Motorcycle / Scooter', tab: 'Bike', space: { width: 1, length: 2.2 }, hint: 'e.g. Honda Activa, Royal Enfield Classic', icon: 'bike' },
  { id: 'hatchback', label: 'Small Car', tab: 'Small', space: { width: 1.8, length: 4 }, hint: 'e.g. Maruti Swift, Hyundai i20, Tata Tiago', icon: 'car' },
  { id: 'sedan', label: 'Medium Car', tab: 'Medium', space: { width: 2, length: 4.5 }, hint: 'e.g. Honda City, Hyundai Creta, Maruti Brezza', icon: 'car' },
  { id: 'suv', label: 'Large Car', tab: 'Large', space: { width: 2.5, length: 5.5 }, hint: 'e.g. Toyota Innova, Mahindra XUV700, Toyota Fortuner', icon: 'car' },
  { id: 'van', label: 'Van & Minibus', tab: 'Van', space: { width: 2.5, length: 7.5 }, hint: 'e.g. Force Traveller, Tata Winger', icon: 'van' },
]

export const BOOKING_TYPES = [
  { id: 'all', label: 'All bookings', badge: 'Maximum earnings', hint: 'Accept both monthly and hourly / daily bookings.' },
  { id: 'standard', label: 'Hourly / daily bookings', hint: 'Drivers book your space for a few hours or days.' },
  { id: 'monthly', label: 'Monthly bookings', hint: 'One driver uses your space every month. Steady, regular income.' },
]

export const DAYS = [
  { id: 'mon', label: 'Monday', short: 'Mon' },
  { id: 'tue', label: 'Tuesday', short: 'Tue' },
  { id: 'wed', label: 'Wednesday', short: 'Wed' },
  { id: 'thu', label: 'Thursday', short: 'Thu' },
  { id: 'fri', label: 'Friday', short: 'Fri' },
  { id: 'sat', label: 'Saturday', short: 'Sat' },
  { id: 'sun', label: 'Sunday', short: 'Sun' },
]

export const SCHEDULES = [
  { id: 'always', label: 'Always available', badge: 'Recommended', hint: 'Monday – Sunday, 24 hours' },
  { id: 'working', label: 'While I’m at work', hint: 'Monday – Friday, 9:00 AM – 7:00 PM' },
  { id: 'custom', label: 'Custom', hint: 'Choose your own days and times' },
]

/** Default custom schedule: weekdays 9–7, weekends off. */
export const defaultCustomSchedule = () =>
  Object.fromEntries(DAYS.map((d, i) => [d.id, { on: i < 5, start: '09:00', end: '19:00' }]))

export const ACCESS_METHODS = [
  { id: 'guard', label: 'Security guard at the gate', hint: 'Driver shows their SpareSpot booking code', icon: 'user' },
  { id: 'open', label: 'Open access', hint: 'No gate — drivers can park directly', icon: 'parking' },
  { id: 'key', label: 'Key or remote', hint: 'You hand over a key, remote or gate pass', icon: 'lock' },
  { id: 'rfid', label: 'RFID / boom barrier', hint: 'Tag or card needed at the barrier', icon: 'ticket' },
]

export const to12h = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** One-line description of a listing's availability. */
export function describeSchedule(availability) {
  if (!availability?.schedule) return '—'
  if (availability.schedule !== 'custom') return SCHEDULES.find((s) => s.id === availability.schedule).hint
  // Group consecutive days with the same hours: "Mon–Fri, 9:00 AM – 7:00 PM; Sat, 10:00 AM – 2:00 PM"
  const groups = []
  DAYS.forEach((d, i) => {
    const day = availability.custom?.[d.id]
    if (!day?.on) return
    const last = groups.at(-1)
    if (last && last.end === i - 1 && last.start === day.start && last.stop === day.end) last.end = i
    else groups.push({ from: i, end: i, start: day.start, stop: day.end })
  })
  if (!groups.length) return 'No days selected'
  return groups
    .map((g) => {
      const days = g.from === g.end ? DAYS[g.from].short : `${DAYS[g.from].short}–${DAYS[g.end].short}`
      return `${days}, ${to12h(g.start)} – ${to12h(g.stop)}`
    })
    .join('; ')
}

export const CANCELLATION_POLICIES = [
  { id: 'flexible', label: 'Flexible', badge: 'Most bookings', hint: 'Free cancellation until 1 hour before the booking starts', hours: 1 },
  { id: 'moderate', label: 'Moderate', hint: 'Free cancellation until 24 hours before the booking starts', hours: 24 },
  { id: 'strict', label: 'Strict', hint: 'Non-refundable once booked', hours: null },
]

/**
 * What the driver is told next to the Reserve button, e.g.
 * "Free cancellation until 24 hours before" or "Non-refundable (starts in less than 24 hours)".
 */
export function cancellationText(policyId, start) {
  const policy = CANCELLATION_POLICIES.find((p) => p.id === policyId)
  if (!policy) return null
  if (policy.hours == null) return 'Non-refundable'
  const unit = policy.hours === 1 ? '1 hour' : `${policy.hours} hours`
  if (start && new Date(start) - Date.now() < policy.hours * 3600000) return `Non-refundable (starts in less than ${unit})`
  return `Free cancellation until ${unit} before it starts`
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const hhmm12 = (t) => (t === '24:00' ? '11:59 PM' : to12h(t))

/**
 * Opening hours from booking windows ({ day: 0 = Sunday, start, end }), Monday first,
 * grouping days with the same hours: [{ days: 'Monday – Friday', hours: '9:00 AM – 7:00 PM' }].
 */
export function openingHours(windows = []) {
  const order = [1, 2, 3, 4, 5, 6, 0]
  const byDay = order.map((d) => {
    const w = windows.filter((x) => x.day === d).sort((a, b) => a.start.localeCompare(b.start))
    return { d, key: w.map((x) => `${x.start}-${x.end}`).join(','), w }
  })
  const groups = []
  byDay.forEach((x, i) => {
    if (!x.key) return
    const last = groups.at(-1)
    if (last && last.key === x.key && last.to === i - 1) last.to = i
    else groups.push({ key: x.key, from: i, to: i, w: x.w })
  })
  return groups.map((g) => ({
    days: g.from === g.to ? DAY_NAMES[order[g.from]] : `${DAY_NAMES[order[g.from]]} – ${DAY_NAMES[order[g.to]]}`,
    hours: g.w.map((x) => (x.start === '00:00' && x.end === '24:00' ? 'Open 24 hours' : `${hhmm12(x.start)} – ${hhmm12(x.end)}`)).join(', '),
  }))
}
