import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checkAvailability, generateOtp, priceBooking, rangesOverlap, scheduleToWindows, toIst } from '../src/services/bookingRules.js'

// Helper: an IST wall-clock time as a Date.
const ist = (s) => new Date(`${s}+05:30`)

describe('rangesOverlap', () => {
  const a = [ist('2026-12-07T10:00'), ist('2026-12-07T12:00')]
  it('detects partial overlap', () => assert.equal(rangesOverlap(...a, ist('2026-12-07T11:00'), ist('2026-12-07T13:00')), true))
  it('detects containment', () => assert.equal(rangesOverlap(...a, ist('2026-12-07T10:30'), ist('2026-12-07T11:00')), true))
  it('allows back-to-back bookings', () => {
    assert.equal(rangesOverlap(...a, ist('2026-12-07T12:00'), ist('2026-12-07T14:00')), false)
    assert.equal(rangesOverlap(...a, ist('2026-12-07T08:00'), ist('2026-12-07T10:00')), false)
  })
})

describe('toIst', () => {
  it('converts UTC to IST date, weekday and minutes', () => {
    // 2026-12-06T20:00Z is Monday 7 Dec 01:30 IST
    assert.deepEqual(toIst(new Date('2026-12-06T20:00:00Z')), { dateStr: '2026-12-07', day: 1, minutes: 90 })
  })
})

describe('checkAvailability', () => {
  const weekdays = { windows: scheduleToWindows('working'), blockedDates: ['2026-12-25'] }

  it('accepts a slot inside the window (Mon 7 Dec 2026)', () => {
    assert.equal(checkAvailability(weekdays, ist('2026-12-07T09:30'), ist('2026-12-07T18:30')), null)
  })
  it('accepts a slot ending exactly at closing time', () => {
    assert.equal(checkAvailability(weekdays, ist('2026-12-07T17:00'), ist('2026-12-07T19:00')), null)
  })
  it('rejects a slot running past the window', () => {
    assert.match(checkAvailability(weekdays, ist('2026-12-07T18:00'), ist('2026-12-07T20:00')), /only open/)
  })
  it('rejects a slot starting before the window', () => {
    assert.match(checkAvailability(weekdays, ist('2026-12-07T08:00'), ist('2026-12-07T10:00')), /only open/)
  })
  it('rejects weekends', () => {
    assert.match(checkAvailability(weekdays, ist('2026-12-06T10:00'), ist('2026-12-06T12:00')), /closed on Sunday/)
  })
  it('rejects blocked dates', () => {
    assert.match(checkAvailability(weekdays, ist('2026-12-25T10:00'), ist('2026-12-25T12:00')), /blocked/)
  })
  it('allows overnight bookings when the spot is open across midnight', () => {
    const allDay = { windows: scheduleToWindows('always') }
    assert.equal(checkAvailability(allDay, ist('2026-12-07T22:30'), ist('2026-12-08T01:30')), null)
    assert.equal(checkAvailability(allDay, ist('2026-12-07T20:00'), ist('2026-12-10T08:00')), null)
  })
  it('rejects overnight bookings when the spot closes at night', () => {
    const lateClose = { windows: [1, 2].map((day) => ({ day, start: '06:00', end: '24:00' })) }
    assert.match(checkAvailability(lateClose, ist('2026-12-07T22:00'), ist('2026-12-08T02:00')), /06:00–24:00 on Tuesday/)
    assert.match(checkAvailability(weekdays, ist('2026-12-07T22:30'), ist('2026-12-07T23:30')), /only open/)
  })
  it('rejects reversed or too-short slots', () => {
    const allDay = { windows: scheduleToWindows('always') }
    assert.match(checkAvailability(allDay, ist('2026-12-07T12:00'), ist('2026-12-07T11:00')), /after start/)
    assert.match(checkAvailability(allDay, ist('2026-12-07T12:00'), ist('2026-12-07T12:15')), /at least/)
  })
  it('allows a booking that ends exactly at midnight on an always-available spot', () => {
    assert.equal(checkAvailability({ windows: scheduleToWindows('always') }, ist('2026-12-07T20:00'), ist('2026-12-08T00:00')), null)
  })
  it('uses each day’s own window in a custom schedule', () => {
    const custom = {
      windows: scheduleToWindows('custom', {
        mon: { on: true, start: '09:00', end: '19:00' },
        sat: { on: true, start: '10:00', end: '14:00' },
        sun: { on: false, start: '09:00', end: '19:00' },
      }),
    }
    assert.equal(checkAvailability(custom, ist('2026-12-12T10:00'), ist('2026-12-12T13:00')), null) // Sat
    assert.match(checkAvailability(custom, ist('2026-12-12T13:00'), ist('2026-12-12T16:00')), /10:00–14:00/)
    assert.match(checkAvailability(custom, ist('2026-12-13T10:00'), ist('2026-12-13T12:00')), /closed on Sunday/) // Sun off
  })
  it('rejects invalid dates and missing availability', () => {
    assert.match(checkAvailability(weekdays, new Date('nope'), ist('2026-12-07T12:00')), /Invalid/)
    assert.match(checkAvailability(null, ist('2026-12-07T10:00'), ist('2026-12-07T12:00')), /no availability/)
  })
})

describe('priceBooking', () => {
  const spot = { pricePerHour: 20, pricePerDay: 150 }
  it('charges per started hour', () => {
    assert.equal(priceBooking(spot, ist('2026-12-07T10:00'), ist('2026-12-07T12:30')).amount, 60)
  })
  it('charges hourly rate × hours (no daily cap) and splits commission', () => {
    const p = priceBooking(spot, ist('2026-12-07T09:00'), ist('2026-12-07T19:00'))
    assert.deepEqual(p, { amount: 200, commission: 30, hostEarning: 170, driverFee: 10, total: 210 })
  })
  it('prices monthly bookings at the monthly rate × months', () => {
    const p = priceBooking({ pricePerMonth: 3000 }, ist('2026-12-07T09:00'), ist('2027-02-05T09:00'), undefined, { months: 2 })
    assert.equal(p.amount, 6000)
  })
  it('refuses hourly pricing for monthly-only spaces', () => {
    assert.throws(() => priceBooking({ pricePerMonth: 3000 }, ist('2026-12-07T09:00'), ist('2026-12-07T10:00')), /monthly/)
  })
  it('works without a daily price', () => {
    assert.equal(priceBooking({ pricePerHour: 20 }, ist('2026-12-07T09:00'), ist('2026-12-07T19:00')).amount, 200)
  })
})

describe('generateOtp', () => {
  it('returns a 4-digit string', () => {
    for (let i = 0; i < 50; i++) assert.match(generateOtp(), /^\d{4}$/)
  })
})
