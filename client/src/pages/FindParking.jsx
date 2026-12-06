import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { SpotDetailPanel, SpotResultCard } from '../components/find/SpotDetails.jsx'
import SpotsMap from '../components/find/SpotsMap.jsx'
import { FILTER_KEYS, filterLabels, filtersFromParams, matchesFilters } from '../lib/aiApi.js'
import { geocodePlace } from '../lib/places.js'
import { fetchDrivingRoute, fetchRoadDistances } from '../lib/route.js'
import { sampleSpots } from '../lib/sampleSpots.js'
import { isOpenFor } from '../lib/openingHours.js'
import { RADII, distanceMetres, fetchSpots, formatDistance, spotTravel, travelMode } from '../lib/spotsApi.js'

// Sample spaces fill empty areas only while developing locally, so the map can be tried
// before real hosts are approved. Live visitors only ever see real listings.
const USE_SAMPLES = import.meta.env.DEV

// Connaught Place, New Delhi: used when there is no search and no device location.
const DEFAULT_CENTER = { lat: 28.6315, lng: 77.2167, label: 'Connaught Place, New Delhi' }

const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const nextHalfHour = (addHours = 0) => {
  const d = new Date()
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0)
  d.setHours(d.getHours() + addHours)
  return d
}
const plus = (v, ms) => toLocalInput(new Date(new Date(v).getTime() + ms))

/** Turns the home page search (hourly or monthly) into a from/until window. */
function initialTimes(params) {
  if (params.get('type') === 'monthly' && params.get('start')) {
    const from = `${params.get('start')}T09:00`
    const months = Number(params.get('months')) || 1
    return { from, until: plus(from, months * 30 * 24 * 3600000) }
  }
  return {
    from: params.get('from') || toLocalInput(nextHalfHour()),
    until: params.get('until') || toLocalInput(nextHalfHour(3)),
  }
}

const SHOW = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Available' },
  { key: 'booked', label: 'Booked' },
]
const VIEW_DEFAULTS = { spot: null, show: 'all', radius: RADII[0] }

export default function FindParking() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  // The place and time come from the search on the home page.
  const [{ from, until }] = useState(() => initialTimes(params))
  const [center, setCenter] = useState(() => {
    const lat = Number(params.get('lat'))
    const lng = Number(params.get('lng'))
    return Number.isFinite(lat) && Number.isFinite(lng) && params.get('lat') ? { lat, lng, label: params.get('q') } : null
  })

  // Results
  const [result, setResult] = useState({ key: null, spots: [] })
  const [hoveredId, setHoveredId] = useState(null)
  const panelRef = useRef(null)
  // Which circle on the map the list covers: 5 km (default) or 10 km.
  // The open space, filter and circle live in the address (replacing the entry, not adding one),
  // so going back from a space's page returns to exactly this view with the same card open.
  const updateView = (changes) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        for (const [key, value] of Object.entries(changes)) {
          if (value == null || value === VIEW_DEFAULTS[key]) next.delete(key)
          else next.set(key, String(value))
        }
        return next
      },
      { replace: true },
    )
  const selectedId = params.get('spot')
  const setSelectedId = (spot) => updateView({ spot })
  const show = SHOW.some((o) => o.key === params.get('show')) ? params.get('show') : VIEW_DEFAULTS.show
  const setShow = (value) => updateView({ show: value })
  const radius = RADII.includes(Number(params.get('radius'))) ? Number(params.get('radius')) : VIEW_DEFAULTS.radius

  // No coordinates yet: look up the typed place, else use the device location, else central Delhi.
  const q = params.get('q')
  useEffect(() => {
    if (center) return
    const ctrl = new AbortController()
    const locateDevice = () =>
      navigator.geolocation
        ? navigator.geolocation.getCurrentPosition(
            (p) => setCenter({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'Your location' }),
            () => setCenter(DEFAULT_CENTER),
            { timeout: 8000 },
          )
        : setCenter(DEFAULT_CENTER)
    if (q)
      geocodePlace(q, ctrl.signal)
        .then((hit) => (hit ? setCenter(hit) : locateDevice()))
        .catch(() => {})
    else locateDevice()
    return () => ctrl.abort()
  }, [center, q])

  // Load spots around the centre for the chosen time (hourly searches only list spaces open for the whole stay).
  const monthly = params.get('type') === 'monthly'
  const requestKey = center ? `${center.lat},${center.lng},${from},${until}` : null
  useEffect(() => {
    if (!center) return
    const ctrl = new AbortController()
    const area = (center.label || 'Nearby').split(',')[0].trim()
    // Load the whole 10 km once; switching circles then just filters, with no new request.
    // Sample spaces (dev only) follow the same opening-hours rule as real ones.
    const samples = () => sampleSpots(center, area).filter((s) => monthly || isOpenFor(s.availability, from, until))
    fetchSpots({ lat: center.lat, lng: center.lng, from, to: until, radius: RADII.at(-1), monthly }, ctrl.signal)
      .then((spots) => setResult(spots.length || !USE_SAMPLES ? { key: requestKey, spots } : { key: requestKey, spots: samples() }))
      .catch(() => !ctrl.signal.aborted && setResult({ key: requestKey, spots: USE_SAMPLES ? samples() : [], failed: !USE_SAMPLES }))
    return () => ctrl.abort()
  }, [center, from, until, monthly, requestKey])
  // Road distance to every space in this search, fetched before the list is shown (one request), so the
  // drive time and distance on a card are final and don't change when the space is opened.
  const [roads, setRoads] = useState({ key: null, byId: {} })
  useEffect(() => {
    if (!center || result.key !== requestKey) return
    const ctrl = new AbortController()
    const list = result.spots
    fetchRoadDistances(
      center,
      list.map((s) => s.approxLocation),
      ctrl.signal,
    )
      .then((d) => setRoads({ key: requestKey, byId: Object.fromEntries(list.map((s, i) => [s.id, d[i]])) }))
      .catch(() => {})
    return () => ctrl.abort()
  }, [center, result, requestKey])
  // Results belong to one search; anything else means a newer one is loading.
  const loading = !center || result.key !== requestKey || roads.key !== requestKey

  const hours = (new Date(until) - new Date(from)) / 3600000
  // Monthly searches are priced by the month, hourly ones by the hour.
  const [months] = useState(() => (params.get('type') === 'monthly' ? Number(params.get('months')) || 1 : null))

  // Filters from an AI search ("covered, under ₹80/hr"), carried in the address. Removing them shows every space again.
  const aiFilters = useMemo(() => filtersFromParams(params), [params])
  const clearAiFilters = () => updateView(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))

  // Spaces inside the chosen circle (and matching the AI filters, if any).
  const inCircle = useMemo(() => {
    if (!center) return []
    return result.spots
      .map((s) => ({ ...s, distance: distanceMetres(center, s.approxLocation), roadDistance: roads.byId[s.id] ?? null }))
      .filter((s) => s.distance <= radius)
  }, [result.spots, center, radius, roads])
  const inArea = useMemo(() => inCircle.filter((s) => matchesFilters(s, aiFilters, monthly)), [inCircle, aiFilters, monthly])
  const spots = useMemo(() => inArea.filter((s) => (show === 'available' ? s.available : show === 'booked' ? !s.available : true)), [inArea, show])

  // Closest first. Available spaces always come before booked ones.
  const ranked = useMemo(() => [...spots].sort((a, b) => Number(b.available) - Number(a.available) || spotTravel(a).distance - spotTravel(b).distance), [spots])

  // Nothing opens until the search (and its road distances) has loaded, so the panel shows final numbers.
  const selected = loading ? null : (spots.find((s) => s.id === selectedId) ?? null)

  // Road route from the searched place to the chosen space, for that space's vehicle. Kept only for the space it was fetched for.
  const [routeFor, setRouteFor] = useState({ id: null, route: null })
  useEffect(() => {
    if (!selected || !center) return
    const ctrl = new AbortController()
    fetchDrivingRoute(center, selected.approxLocation, selected.type, ctrl.signal)
      .then((route) => setRouteFor({ id: selected.id, route }))
      .catch(() => {})
    return () => ctrl.abort()
  }, [selected, center])
  const route = selected && routeFor.id === selected.id ? routeFor.route : null

  // On phones the panel sits below the map, so bring the details into view.
  useEffect(() => {
    if (selectedId && window.matchMedia('(max-width: 1023px)').matches) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [selectedId])

  const counts = useMemo(() => {
    const available = inArea.filter((s) => s.available).length
    return { all: inArea.length, available, booked: inArea.length - available }
  }, [inArea])

  const emptyMessage =
    loading || spots.length
      ? null
      : result.failed
        ? 'We could not load spaces right now. Please try again in a moment.'
        : inArea.length
          ? 'No spaces match this filter. Try showing all spaces.'
          : aiFilters && inCircle.length
            ? `None of the ${inCircle.length} spaces here match your AI filters. Remove a filter to see them.`
          : radius < RADII.at(-1) && result.spots.length
            ? `No spaces within ${radius / 1000} km. Click the 10 km circle to see more.`
            : 'No spaces listed here yet. Try a nearby area, or check back soon.'

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-50"
        >
          <Icon name="back" className="size-4" /> Back
        </button>

        {/* Show all, available or booked spaces on the map */}
        <div role="radiogroup" aria-label="Show" className="inline-flex rounded-full bg-white p-1 ring-1 ring-brand-100">
          {SHOW.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={show === s.key}
              onClick={() => setShow(s.key)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold transition ${
                show === s.key ? 'bg-brand-600 text-white' : 'text-mist-600 hover:text-brand-700'
              }`}
            >
              {s.key === 'available' && <span className="size-2 rounded-full bg-emerald-400" />}
              {s.key === 'booked' && <span className="size-2 rounded-full bg-mist-300" />}
              {s.label}
              <span className={`text-xs ${show === s.key ? 'text-brand-100' : 'text-mist-400'}`}>{counts[s.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {aiFilters && <AiFilterBar filters={aiFilters} monthly={monthly} hidden={inCircle.length - inArea.length} onClear={clearAiFilters} />}

      {/* minmax(0, …) columns: never wider than the screen, so wide rows inside (feature tags) scroll within their card */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[26rem_minmax(0,1fr)]">
        {/* Results beside the map (below it on phones) */}
        <aside ref={panelRef} aria-label="Parking spaces" className="order-2 flex min-w-0 scroll-mt-20 flex-col lg:order-1 lg:h-[calc(100dvh-11rem)]">
          {selected ? (
            <SpotDetailPanel
              key={selected.id}
              spot={selected}
              hours={hours}
              months={months}
              from={from}
              until={until}
              onBack={() => setSelectedId(null)}
              onReserve={() => navigate(`/spots/${selected.id}/book?${new URLSearchParams(months ? { from, months } : { from, until })}`)}
              detailsUrl={`/spots/${selected.id}?${new URLSearchParams({ from, until, lat: center.lat, lng: center.lng, q: center.label ?? '' })}`}
            />
          ) : (
            <>
              <p className="mb-2 px-1 text-sm font-semibold text-mist-600">
                {loading ? 'Finding spaces…' : `${ranked.length} space${ranked.length === 1 ? '' : 's'} within ${radius / 1000} km`}
              </p>
              <ul className="space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1 lg:pb-1">
                {loading &&
                  [0, 1, 2].map((i) => (
                    <li key={`skeleton-${i}`} aria-hidden="true" className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-brand-100" />
                  ))}
                {!loading &&
                  ranked.map((s) => (
                    <li key={s.id}>
                      <SpotResultCard
                        spot={s}
                        hours={hours}
                        months={months}
                        selected={s.id === selectedId}
                        onSelect={() => setSelectedId(s.id)}
                        onHover={setHoveredId}
                        onReserve={() => navigate(`/spots/${s.id}/book?${new URLSearchParams(months ? { from, months } : { from, until })}`)}
                      />
                    </li>
                  ))}
                {emptyMessage && <li className="font-body rounded-2xl bg-white p-6 text-center text-sm text-mist-500 ring-1 ring-brand-100">{emptyMessage}</li>}
              </ul>
            </>
          )}
        </aside>

        {/* Map. Clicking a marker shows that space in the panel. */}
        <div className="relative order-1 lg:order-2">
          {center ? (
            <SpotsMap
              center={center}
              spots={spots}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelect={setSelectedId}
              route={route}
              routeText={selected && route ? travelText(selected) : ''}
              radius={radius}
              onRadiusChange={(r) => updateView({ radius: r, spot: null })}
              className="h-[calc(100dvh-16rem)] min-h-[28rem] rounded-3xl ring-1 ring-brand-100 lg:h-[calc(100dvh-11rem)]"
            />
          ) : (
            <div className="grid h-[calc(100dvh-16rem)] min-h-[28rem] place-items-center rounded-3xl bg-brand-50 text-sm font-semibold text-mist-500 ring-1 ring-brand-100 lg:h-[calc(100dvh-11rem)]">
              Finding your area…
            </div>
          )}

          {/* Status over the map */}
          {(loading && center) || emptyMessage ? (
            <p className="font-body pointer-events-none absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-semibold text-mist-600 shadow-lg ring-1 ring-brand-100">
              {loading ? (
                <>
                  <Icon name="spinner" className="size-4 animate-spin text-brand-500" /> Finding spaces…
                </>
              ) : (
                <>
                  <Icon name="info" className="size-4 shrink-0 text-brand-500" /> {emptyMessage}
                </>
              )}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/** "3.8 km · 12 min drive": the map label, from the same numbers as the card and panel. */
function travelText(spot) {
  const t = spotTravel(spot)
  return `${t.exact ? '' : '≈ '}${formatDistance(t.distance)} · ${t.minutes} min ${travelMode(spot.type).verb}`
}

/** AI feature 1: what the AI understood from the driver's sentence, and the filters it applied. */
function AiFilterBar({ filters, monthly, hidden, onClear }) {
  const labels = filterLabels(filters, monthly)
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-50 to-white px-4 py-3 ring-1 ring-brand-100">
      <Icon name="sparkles" className="size-4 shrink-0 text-brand-600" />
      <p className="font-body min-w-0 flex-1 text-sm text-brand-900">
        <span className="font-bold">AI search: </span>
        {filters.summary || 'Filters from your search'}
        {hidden > 0 && <span className="text-mist-500"> · {hidden} space{hidden === 1 ? '' : 's'} hidden by filters</span>}
      </p>
      {labels.map((l) => (
        <span key={l} className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200">
          {l}
        </span>
      ))}
      {labels.length > 0 && (
        <button type="button" onClick={onClear} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-mist-600 hover:bg-mist-100">
          <Icon name="close" className="size-3.5" /> Clear filters
        </button>
      )}
    </div>
  )
}
