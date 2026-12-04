import { PIN_FORMAT, lookupPincode } from './pincode.js'

/*
 * Address and pincode suggestions for the "Park at" search box, limited to India.
 *   - A 6-digit pincode lists every post office area under it (India Post).
 *   - Text lists landmarks, areas and streets (Photon, an OpenStreetMap search built for
 *     type-ahead) plus matching post office areas with their pincodes (India Post).
 * Both services are free and allow calls straight from the browser.
 */

const INDIA_BBOX = '68.1,6.5,97.4,35.7'
const MAX = 7

const join = (...parts) => [...new Set(parts.filter(Boolean))].join(', ')

async function getJson(url, signal) {
  const timeout = AbortSignal.timeout(6000)
  const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const fromPostOffice = (o) => ({
  id: `po-${o.Name}-${o.Pincode}`,
  kind: 'pincode',
  title: o.Name,
  subtitle: join(o.District, o.State),
  pincode: o.Pincode,
  value: `${join(o.Name, o.District, o.State)} ${o.Pincode}`,
})

/** Every post office area under one pincode. */
async function byPincode(pin, signal) {
  const [data] = await getJson(`https://api.postalpincode.in/pincode/${pin}`, signal)
  const offices = data?.Status === 'Success' ? (data.PostOffice ?? []) : []
  return offices.map(fromPostOffice)
}

/** Post office areas whose name matches the text, e.g. "Lajpat Nagar" -> 110024. */
async function byPostOfficeName(text, signal) {
  const [data] = await getJson(`https://api.postalpincode.in/postoffice/${encodeURIComponent(text)}`, signal)
  const offices = data?.Status === 'Success' ? (data.PostOffice ?? []) : []
  return offices.slice(0, 4).map(fromPostOffice)
}

/** Landmarks, localities and streets in India. */
async function byPlaceName(text, signal) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(text)}&limit=8&lang=en&bbox=${INDIA_BBOX}`
  const data = await getJson(url, signal)
  return (data.features ?? [])
    .filter((f) => f.properties?.countrycode === 'IN' && f.properties?.name)
    .map((f) => {
      const p = f.properties
      const [lng, lat] = f.geometry?.coordinates ?? []
      const city = p.city || p.county
      const subtitle = join(p.street !== p.name && p.street, p.district !== p.name && p.district, city !== p.name && city, p.state)
      return {
        id: `osm-${p.osm_type}${p.osm_id}`,
        kind: 'place',
        title: p.name,
        subtitle,
        pincode: p.postcode && PIN_FORMAT.test(p.postcode) ? p.postcode : null,
        lat,
        lng,
        value: [join(p.name, subtitle), p.postcode].filter(Boolean).join(' '),
      }
    })
}

/**
 * Suggestions for what the user has typed so far.
 * Resolves to { items, hint } where hint is a short note to show instead of results (or null).
 */
export async function suggestPlaces(query, signal) {
  const q = query.trim()
  if (/^\d+$/.test(q)) {
    if (q.length < 6) return { items: [], hint: 'Keep typing the 6-digit pincode' }
    if (!PIN_FORMAT.test(q)) return { items: [], hint: 'Indian pincodes are 6 digits and do not start with 0' }
    const items = await byPincode(q, signal).catch(async (err) => {
      if (signal?.aborted) throw err
      // Fall back to the shared helper's single-area answer.
      const r = await lookupPincode(q, signal)
      return r.status === 'valid' ? [fromPostOffice({ Name: r.area, District: r.district, State: r.state, Pincode: q })] : []
    })
    return { items: items.slice(0, MAX), hint: items.length ? null : 'We could not find that pincode' }
  }
  if (q.length < 3) return { items: [], hint: null }

  const [places, offices] = await Promise.allSettled([byPlaceName(q, signal), byPostOfficeName(q, signal)])
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  const seen = new Set()
  const items = [...(places.value ?? []).slice(0, 5), ...(offices.value ?? [])].filter((s) => {
    const key = `${s.title.toLowerCase()}|${s.pincode ?? s.subtitle.toLowerCase()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return { items: items.slice(0, MAX), hint: null }
}

/** Best guess map position for free text, e.g. "Sector 18 Noida". Resolves to { lat, lng, label } or null. */
export async function geocodePlace(text, signal) {
  const q = text.trim()
  if (!q) return null
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1&lang=en&bbox=${INDIA_BBOX}`
  try {
    const data = await getJson(url, signal)
    const f = data.features?.[0]
    if (!f) return null
    const [lng, lat] = f.geometry.coordinates
    return { lat, lng, label: f.properties?.name ?? q }
  } catch (err) {
    if (signal?.aborted) throw err
    return null
  }
}
