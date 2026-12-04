// Suggested starting prices (₹). These are rule-of-thumb starting points from the
// space type and vehicle size, not live market data. Tune them once real bookings exist.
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

const round = (n, step) => Math.max(step, Math.round(n / step) * step)

export function suggestPrices({ spaceType, vehicleSize, covered, evShare }) {
  const base = BASE[spaceType] ?? BASE.society
  let f = SIZE_FACTOR[vehicleSize] ?? 1
  if (covered) f *= 1.1
  if (evShare) f *= 1.15
  return {
    hour: round(base.hour * f, 5),
    day: round(base.day * f, 10),
    month: round(base.month * f, 100),
  }
}

export const PRICE_LABELS = {
  hour: { label: 'Hourly', unit: 'per hour', icon: 'clock' },
  day: { label: 'Daily', unit: 'per day', icon: 'calendar' },
  month: { label: 'Monthly', unit: 'per month', icon: 'calendar' },
}
