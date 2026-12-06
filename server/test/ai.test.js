// Tests for the checks applied to the AI's answers (no AI calls: these are the pure clean-up functions).
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { baselinePrices, cleanPrices, marketStats } from '../src/services/aiPricing.js'
import { cleanSearch } from '../src/services/aiSearch.js'
import { fitLength, toParagraph } from '../src/services/aiDescription.js'
import { bookingFacts, tidyConversation } from '../src/services/aiSupport.js'
import { refundOnCancel } from '../src/services/bookingRules.js'

const NOW = '2026-12-05T14:10' // a Saturday afternoon
const intent = (over = {}) => ({
  place: 'Saket, New Delhi',
  bookingType: 'hourly',
  from: '2026-12-06T18:00',
  until: '2026-12-06T21:00',
  monthlyStart: null,
  months: null,
  vehicle: 'car',
  maxPrice: 80,
  covered: true,
  evCharger: false,
  cctv: false,
  summary: 'Covered car parking near Saket, tomorrow 6–9 pm, under ₹80/hr',
  ...over,
})

describe('cleanSearch', () => {
  it('keeps a good hourly search as it is', () => {
    const s = cleanSearch(intent(), NOW)
    assert.deepEqual(
      { place: s.place, type: s.type, from: s.from, until: s.until },
      { place: 'Saket, New Delhi', type: 'hourly', from: '2026-12-06T18:00', until: '2026-12-06T21:00' },
    )
    assert.deepEqual(s.filters, { vehicle: 'car', maxPrice: 80, covered: true, evCharger: false, cctv: false })
  })
  it('starts at the next half hour when no time was given', () => {
    const s = cleanSearch(intent({ from: null, until: null }), NOW)
    assert.equal(s.from, '2026-12-05T14:30')
    assert.equal(s.until, '2026-12-05T17:30')
  })
  it('replaces a start time in the past', () => {
    assert.equal(cleanSearch(intent({ from: '2026-12-01T10:00', until: '2026-12-01T12:00' }), NOW).from, '2026-12-05T14:30')
  })
  it('gives a 3-hour stay when the end is missing or before the start', () => {
    assert.equal(cleanSearch(intent({ until: null }), NOW).until, '2026-12-06T21:00')
    assert.equal(cleanSearch(intent({ until: '2026-12-06T17:00' }), NOW).until, '2026-12-06T21:00')
  })
  it('rejects badly formatted times', () => {
    assert.equal(cleanSearch(intent({ from: 'tomorrow 6pm' }), NOW).from, '2026-12-05T14:30')
  })
  it('caps a stay at 30 days', () => {
    assert.equal(cleanSearch(intent({ until: '2027-06-01T00:00' }), NOW).until, '2027-01-05T18:00')
  })
  it('drops nonsense prices and unknown vehicles', () => {
    const s = cleanSearch(intent({ maxPrice: -5, vehicle: 'truck' }), NOW)
    assert.equal(s.filters.maxPrice, null)
    assert.equal(s.filters.vehicle, null)
  })
  it('turns monthly searches into a start date and a 1/3/6/12-month length', () => {
    const s = cleanSearch(intent({ bookingType: 'monthly', monthlyStart: '2027-01-01', months: 2 }), NOW)
    assert.deepEqual({ type: s.type, start: s.start, months: s.months }, { type: 'monthly', start: '2027-01-01', months: 1 })
    assert.equal(cleanSearch(intent({ bookingType: 'monthly', months: 5 }), NOW).months, 6)
    assert.equal(cleanSearch(intent({ bookingType: 'monthly', monthlyStart: '2026-01-01' }), NOW).start, '2026-12-05')
  })
  it('allows a search with no place (the map then uses the device location)', () => {
    assert.equal(cleanSearch(intent({ place: '  ' }), NOW).place, null)
  })
})

describe('cleanPrices', () => {
  const baseline = baselinePrices({ spaceType: 'basement', vehicleSize: 'hatchback', covered: false, evShare: false }) // 30 / 180 / 3000
  it('rounds like the website (₹5 / ₹10 / ₹100)', () => {
    assert.deepEqual(cleanPrices({ hour: 33, day: 186, month: 3240 }, baseline, ['hour', 'day', 'month']), { hour: 35, day: 190, month: 3200 })
  })
  it('only prices the booking types the host offers', () => {
    assert.deepEqual(cleanPrices({ hour: 30, day: 180, month: 3000 }, baseline, ['month']), { month: 3000 })
  })
  it('falls back to the rule-of-thumb price when the AI leaves one out', () => {
    assert.deepEqual(cleanPrices({ hour: null, day: 200, month: null }, baseline, ['hour', 'day']), { hour: 30, day: 200 })
  })
  it('keeps prices within 0.4×–2.5× of the rule-of-thumb price', () => {
    assert.deepEqual(cleanPrices({ hour: 1, day: 99999, month: 3000 }, baseline, ['hour', 'day', 'month']), { hour: 10, day: 450, month: 3000 })
  })
  it('keeps hourly ≤ daily ≤ monthly', () => {
    const p = cleanPrices({ hour: 70, day: 75, month: 450 }, baseline, ['hour', 'day', 'month'])
    assert.ok(p.hour <= p.day && p.day <= p.month, JSON.stringify(p))
  })
})

describe('marketStats', () => {
  it('takes the median of each price, ignoring missing ones', () => {
    const spots = [{ pricePerHour: 20 }, { pricePerHour: 40, pricePerMonth: 3000 }, { pricePerHour: 30 }, { pricePerDay: 0 }]
    assert.deepEqual(marketStats(spots), { count: 4, hour: 30, day: null, month: 3000 })
  })
})

describe('fitLength (listing description)', () => {
  it('keeps a short description and strips markdown', () => {
    assert.equal(fitLength('**Covered**  basement bay.\n\n\n\nGuard 24 hours.'), 'Covered basement bay.\n\nGuard 24 hours.')
  })
  it('turns a description with bullets or line breaks into one paragraph', () => {
    assert.equal(toParagraph('- Covered basement space\n- 2 min from Saket metro\n* SUV fits.'), 'Covered basement space. 2 min from Saket metro. SUV fits.')
    assert.equal(toParagraph('Safe basement parking.\n\n1. Near the metro.'), 'Safe basement parking. Near the metro.')
    assert.equal(toParagraph('Already one paragraph. Nothing to change.'), 'Already one paragraph. Nothing to change.')
  })
  it('turns numbered entry steps into one paragraph, keeping numbers like gate 10', () => {
    assert.equal(
      toParagraph('1. Enter from gate no 10.\n2. Show your SpareSpot booking code at the gate.\n3. Park in slot 20A'),
      'Enter from gate no 10. Show your SpareSpot booking code at the gate. Park in slot 20A.',
    )
  })
  it('cuts an over-long description at the last full sentence', () => {
    const long = `${'A sentence about the space. '.repeat(30)}`
    const out = fitLength(long)
    assert.ok(out.length <= 600)
    assert.ok(out.endsWith('.'))
  })
})

describe('refundOnCancel', () => {
  const now = new Date('2026-12-05T10:00:00Z')
  const inHours = (h) => new Date(now.getTime() + h * 3_600_000)
  it('flexible: free until 1 hour before', () => {
    assert.equal(refundOnCancel('flexible', inHours(2), now), true)
    assert.equal(refundOnCancel('flexible', inHours(0.5), now), false)
  })
  it('moderate: free until 24 hours before', () => {
    assert.equal(refundOnCancel('moderate', inHours(25), now), true)
    assert.equal(refundOnCancel('moderate', inHours(23), now), false)
  })
  it('strict: never refunded', () => assert.equal(refundOnCancel('strict', inHours(500), now), false))
})

describe('bookingFacts (support assistant)', () => {
  const now = new Date('2026-12-05T10:00:00Z')
  const booking = (over = {}) => ({
    _id: '6750a1b2c3d4e5f6a7b8c9d0',
    status: 'booked',
    start: new Date('2026-12-06T12:30:00Z'), // 6 pm IST
    end: new Date('2026-12-06T15:30:00Z'),
    vehicleNo: 'DL01AB1234',
    amount: 90,
    driverFee: 10,
    otp: '4821',
    spotId: { title: 'Covered Basement Bay', area: 'Saket', cancellation: 'moderate', accessMethod: 'guard', accessNotes: 'Use gate 2' },
    ...over,
  })
  it('gives an upcoming booking its gate code, refund result and deadline (in IST)', () => {
    const f = bookingFacts(booking(), now)
    assert.equal(f.gateCode, '4821')
    assert.equal(f.hostInstructions, 'Use gate 2')
    assert.equal(f.paid, '₹100')
    assert.equal(f.ifCancelledNow, 'full refund of ₹100')
    assert.match(f.freeCancellationUntil, /5 Dec,? 2026.*6:00\s?pm IST/i)
  })
  it('says no refund inside the window', () => {
    assert.equal(bookingFacts(booking({ start: new Date('2026-12-05T20:00:00Z') }), now).ifCancelledNow, 'no refund (outside the free-cancellation window)')
  })
  it('hides the gate code once a booking is over or cancelled', () => {
    assert.equal(bookingFacts(booking({ status: 'completed' }), now).gateCode, undefined)
    const c = bookingFacts(booking({ status: 'cancelled', refunded: true }), now)
    assert.equal(c.gateCode, undefined)
    assert.equal(c.refunded, 'yes, full refund of ₹100')
  })
})

describe('tidyConversation (support assistant)', () => {
  it('drops a leading assistant greeting and merges repeated roles', () => {
    const out = tidyConversation([
      { role: 'assistant', content: 'Hi! How can I help?' },
      { role: 'user', content: 'Where is my' },
      { role: 'user', content: 'gate code?' },
    ])
    assert.deepEqual(out, [{ role: 'user', content: 'Where is my\ngate code?' }])
  })
  it('keeps only the last 12 turns', () => {
    const msgs = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: String(i) }))
    msgs.push({ role: 'user', content: 'last' })
    const out = tidyConversation(msgs.slice(0, -1).concat({ role: 'assistant', content: 'x' }, { role: 'user', content: 'last' }))
    assert.ok(out.length <= 12)
    assert.equal(out[0].role, 'user')
    assert.equal(out.at(-1).content, 'last')
  })
  it('refuses a conversation that ends with the assistant', () => {
    assert.throws(() => tidyConversation([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hello' }]))
  })
})
