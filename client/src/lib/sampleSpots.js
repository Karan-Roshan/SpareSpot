/*
 * Sample spaces for trying the map before real hosts are approved nearby.
 * They are generated around the searched point, so the page works for any area.
 * The Find parking page labels them clearly as samples. Remove once real listings exist.
 */
import { demoPhotos } from './demoPhotos.js'

const KINDS = [
  { spaceType: 'basement', title: 'Covered Basement Bay', covered: true, accessMethod: 'guard' },
  { spaceType: 'society', title: 'Society Parking Slot', covered: false, accessMethod: 'guard' },
  { spaceType: 'driveway', title: 'Private Driveway', covered: false, accessMethod: 'open' },
  { spaceType: 'office', title: 'Office Parking Bay', covered: true, accessMethod: 'rfid' },
  { spaceType: 'garage', title: 'Lock-Up Garage', covered: true, accessMethod: 'key' },
  { spaceType: 'plot', title: 'Open Plot Parking', covered: false, accessMethod: 'open' },
  { spaceType: 'shop', title: 'Shop Front Parking', covered: false, accessMethod: 'open' },
]
const SIZES = ['hatchback', 'sedan', 'suv', 'sedan', 'bike', 'hatchback', 'suv']
const HOSTS = ['Priya', 'Rahul', 'Ananya', 'Vikram', 'Sneha', 'Arjun', 'Neha', 'Rohit', 'Kavya', 'Aman', 'Isha', 'Karan', 'Meera', 'Sahil', 'Pooja', 'Dev']
const RATINGS = [4.8, 4.6, 4.3, 4.1, 3.8, 3.6, 3.2, 2.7, null, 4.9, 4.4, 3.9, 2.3, 4.0, null, 4.7]

const ALL_DAY = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: '00:00', end: '24:00' }))
const OFFICE_HOURS = [1, 2, 3, 4, 5].map((day) => ({ day, start: '09:00', end: '19:00' }))
const SHOP_HOURS = [1, 2, 3, 4, 5, 6].map((day) => ({ day, start: '08:00', end: '21:00' }))
const WINDOWS = { office: OFFICE_HOURS, shop: SHOP_HOURS }
const NEARBY = ['Metro station', 'Main market', 'Tech park', 'City hospital', 'Shopping mall', 'Bus depot', 'Railway station']
const POLICIES = ['flexible', 'flexible', 'moderate', 'strict']
const DESCRIPTIONS = {
  basement: (n, area) => `${n} covered bay${n > 1 ? 's' : ''} in the basement of a gated building in ${area}. Well lit, CCTV at the ramp, and a guard at the gate round the clock. Please note: tempo travellers and roof carriers will not fit.`,
  society: (n, area) => `${n} parking slot${n > 1 ? 's' : ''} inside a gated housing society in ${area}. Show your SpareSpot booking code to the security guard at the main gate and they will point you to the slot.`,
  driveway: (n, area) => `Private driveway in front of an independent house in ${area}. Quiet lane, easy to reverse in, and the owner is usually at home if you need help.`,
  office: (n, area) => `${n} bay${n > 1 ? 's' : ''} in an office building in ${area}, free on weekdays during office hours. Tap the RFID card from the host at the boom barrier.`,
  garage: (n, area) => `Lock-up garage behind a house in ${area}. Fully enclosed and dry in the monsoon. Collect the key from the host and lock up when you leave.`,
  plot: (n, area) => `Open private plot in ${area} with room for ${n} vehicle${n > 1 ? 's' : ''}. Gravel surface, easy to get in and out, no gate.`,
  shop: (n, area) => `Parking in front of a shop on the main road in ${area}, free during shop hours. Ask at the counter if you need anything.`,
}

// Small deterministic random so the same search always shows the same samples.
function seeded(seed) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export function sampleSpots(center, areaName = 'Nearby', count = 24) {
  const rand = seeded(Math.round(Math.abs(center.lat * 1000 + center.lng * 1000)))
  return Array.from({ length: count }, (_, i) => {
    const kind = KINDS[i % KINDS.length]
    const angle = rand() * Math.PI * 2
    // Two in three fall inside the 5 km circle (about 300 m to 4 km), the rest between 5 and 9 km.
    const dist = i % 3 === 2 ? 0.05 + rand() * 0.03 : 0.003 + rand() * 0.037
    // ₹150–300 an hour; a full day ₹500–750 in step with it; a month the same as 15 days.
    const hour = 150 + Math.round(rand() * 15) * 10
    const day = Math.round((500 + ((hour - 150) * 250) / 150) / 50) * 50
    const bike = SIZES[i % SIZES.length] === 'bike'
    const rating = RATINGS[i % RATINGS.length]
    const spaces = 1 + Math.floor(rand() * 4)
    const pct = (base) => Math.min(99, Math.max(40, Math.round(base + rand() * 20 - 10)))
    return {
      // Unique per search point, so saving one sample space doesn't mark another area's as saved.
      id: `sample-${Math.round(center.lat * 1000)}_${Math.round(center.lng * 1000)}-${i}`,
      origin: { lat: center.lat, lng: center.lng, q: areaName },
      sample: true,
      cover: demoPhotos(kind.spaceType, i)[0],
      title: kind.title,
      hostName: HOSTS[i % HOSTS.length],
      hostVerified: i % 3 !== 2,
      pincodeVerified: i % 4 !== 3,
      area: areaName,
      spaceType: kind.spaceType,
      count: spaces,
      vehicleSize: SIZES[i % SIZES.length],
      type: bike ? 'bike' : 'car',
      covered: kind.covered,
      wellLit: kind.covered || i % 4 !== 2,
      cctv: kind.accessMethod !== 'open' || i % 3 === 0,
      multiEntry: i % 3 !== 1,
      cancellation: POLICIES[i % POLICIES.length],
      availability: { windows: WINDOWS[kind.spaceType] ?? ALL_DAY },
      description: DESCRIPTIONS[kind.spaceType](spaces, areaName),
      nearby: [NEARBY[i % NEARBY.length], NEARBY[(i + 3) % NEARBY.length]],
      bookingCount: rating == null ? 0 : 10 + Math.floor(rand() * 900),
      evShare: i % 5 === 1,
      accessMethod: kind.accessMethod,
      pricePerHour: hour,
      pricePerDay: day,
      pricePerMonth: day * 15,
      rating,
      reviewCount: rating == null ? 0 : 6 + Math.floor(rand() * 180),
      // Share of reviewers who rated each aspect well (shown as bars on the spot page).
      ratingBreakdown: rating == null ? null : { safety: pct(rating * 18), easyToFind: pct(rating * 20), size: pct(rating * 19) },
      approxLocation: { lat: center.lat + Math.sin(angle) * dist, lng: center.lng + Math.cos(angle) * dist * 1.1 },
      available: i % 4 !== 2,
    }
  })
}

/** One sample space by id, regenerated from the same search point (ids are stable per point). */
export const sampleSpot = (id, center, areaName) => sampleSpots(center, areaName).find((s) => s.id === id) ?? null
