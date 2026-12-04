// Starting assumptions from the brief; tune once real bookings exist.
export const HOST_COMMISSION_RATE = 0.15
export const DRIVER_FEE = 10

export function estimateMonthlyEarnings(pricePerDay, daysPerMonth, commissionRate = HOST_COMMISSION_RATE) {
  const gross = Math.max(0, pricePerDay) * Math.max(0, daysPerMonth)
  const commission = Math.round(gross * commissionRate * 100) / 100
  return { gross, commission, net: gross - commission }
}

export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
