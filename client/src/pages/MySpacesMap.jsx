import { LngLatBounds, Map as MapLibre, Marker, NavigationControl } from 'maplibre-gl'
import { addFoldedAttribution } from '../lib/mapControls.js'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { LivePill, MySpacePanel } from '../components/MySpaceDetails.jsx'
import { findOption, placeName, toMySpot } from '../lib/mySpaces.js'
import RatingPill from '../components/RatingPill.jsx'
import SpaceImage from '../components/SpaceImage.jsx'
import { FeatureTags, PriceBoxes } from '../components/find/SpotDetails.jsx'
import { fetchMyListings } from '../lib/listingsApi.js'
import { MAP_STYLES, MAP_VIEWS } from '../lib/mapStyles.js'
import { ratingTier } from '../lib/rating.js'
import { SPACE_TYPES } from '../lib/spaceTypes.js'
import { priceLabel } from '../lib/spotsApi.js'

const DELHI = { lat: 28.6139, lng: 77.209 }
const find = findOption

/** All of the host's own spaces on one map, laid out like Find parking: cards on the left, map on the right. */
export default function MySpacesMap() {
  const [state, setState] = useState({ status: 'loading', spots: [] })
  const [selectedId, setSelectedId] = useState(null)
  const [hoveredId, setHoveredId] = useState(null)

  useEffect(() => {
    let live = true
    fetchMyListings()
      .then((listings) => live && setState({ status: 'ready', spots: listings.map(toMySpot) }))
      .catch((err) => live && setState({ status: 'error', spots: [], message: err.message }))
    return () => {
      live = false
    }
  }, [])

  const { spots } = state
  const selected = spots.find((s) => s.id === selectedId)
  const onMap = spots.filter((s) => s.location)

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/analytics?view=spaces"
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-50"
          >
            <Icon name="back" className="size-4" /> Back
          </Link>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">My spaces on the map</h1>
        </div>
        <Link
          to="/rent-out"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-50"
        >
          <Icon name="plus" className="size-4" /> Add a space
        </Link>
      </div>

      {/* minmax(0, …) columns: never wider than the screen, so wide rows inside (feature tags) scroll within their card */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[26rem_minmax(0,1fr)]">
        {/* My spaces beside the map (below it on phones); a chosen space opens in full here */}
        <aside aria-label="My spaces" className="order-2 flex min-w-0 flex-col lg:order-1 lg:h-[calc(100dvh-11rem)]">
          {selected ? (
            <MySpacePanel key={selected.id} spot={selected} onBack={() => setSelectedId(null)} />
          ) : (
            <>
              <p className="mb-2 px-1 text-sm font-semibold text-mist-600">
                {state.status === 'loading' ? 'Loading your spaces…' : `${spots.length} space${spots.length === 1 ? '' : 's'} listed`}
              </p>
              <ul className="space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1 lg:pb-1">
                {state.status === 'loading' &&
                  [0, 1, 2].map((i) => <li key={i} aria-hidden="true" className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-brand-100" />)}
                {state.status === 'error' && (
                  <li className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-700 ring-1 ring-red-200">Couldn’t load your spaces: {state.message}</li>
                )}
                {state.status === 'ready' && !spots.length && (
                  <li className="font-body rounded-2xl bg-white p-6 text-center text-sm text-mist-500 ring-1 ring-brand-100">
                    You haven’t listed a space yet.{' '}
                    <Link to="/rent-out" className="font-bold text-brand-700 hover:underline">
                      Add a space
                    </Link>
                  </li>
                )}
                {spots.map((s) => (
                  <li key={s.id}>
                    <MySpaceCard spot={s} onSelect={() => setSelectedId(s.id)} onHover={setHoveredId} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        {/* Only my spaces on the map. Clicking a marker opens that space on the left. */}
        <div className="order-1 lg:order-2">
          <SpacesMap
            spots={onMap}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={setSelectedId}
            className="h-[calc(100dvh-16rem)] min-h-[28rem] rounded-3xl ring-1 ring-brand-100 lg:h-[calc(100dvh-11rem)]"
          />
        </div>
      </div>
    </section>
  )
}

/** The search page's result card, for one of my spaces. */
function MySpaceCard({ spot, onSelect, onHover }) {
  return (
    <article
      onMouseEnter={() => onHover(spot.id)}
      onMouseLeave={() => onHover(null)}
      className={`rounded-2xl bg-white p-4 ring-1 ring-brand-100 transition hover:ring-brand-300 ${spot.live ? '' : 'opacity-75'}`}
    >
      <button type="button" onClick={onSelect} className="flex w-full gap-3 text-left">
        <SpaceImage spot={spot} className={`block h-24 w-28 shrink-0 rounded-xl bg-brand-50 ${spot.live ? '' : 'grayscale'}`} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 leading-snug font-bold text-ink">{placeName(spot)}</span>
          <span className="font-body block truncate text-xs text-mist-500">{find(SPACE_TYPES, spot.spaceType)?.label}</span>
          <PriceBoxes spot={spot} />
        </span>
      </button>
      <FeatureTags spot={spot} className="mt-3" />

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-mist-100 pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="flex items-center gap-1 font-semibold text-mist-700">
            <Icon name="parking" className="size-4 text-brand-500" />
            {spot.count} space{spot.count > 1 ? 's' : ''}
          </span>
          <RatingPill rating={spot.rating} count={spot.reviewCount} />
        </div>
        <LivePill live={spot.live} />
      </div>
    </article>
  )
}

/** The same price marker as Find parking; a taken-down space is greyed out. */
function markerElement(spot, onClick) {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'spot-marker'
  el.dataset.state = spot.live ? 'available' : 'booked'
  el.setAttribute('aria-label', placeName(spot))
  const pill = document.createElement('span')
  pill.className = 'spot-marker__pill'
  const dot = document.createElement('span')
  dot.className = `spot-marker__dot ${ratingTier(spot.rating).dot}`
  const { amount, unit } = priceLabel(spot)
  const small = document.createElement('small')
  small.textContent = unit
  pill.append(dot, amount, small)
  const tip = document.createElement('span')
  tip.className = 'spot-marker__tip'
  el.append(pill, tip)
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick(spot.id)
  })
  return el
}

/** A map with a price marker for each of my spaces, framed to show them all. */
function SpacesMap({ spots, selectedId, hoveredId, onSelect, className = '' }) {
  const el = useRef(null)
  const map = useRef(null)
  const markers = useRef(new Map())
  const onSelectRef = useRef(onSelect)
  const [ready, setReady] = useState(false)
  const [view, setView] = useState('map')

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    const m = new MapLibre({
      container: el.current,
      style: MAP_STYLES.map,
      maxZoom: 19.5,
      center: [DELHI.lng, DELHI.lat],
      zoom: 10,
      attributionControl: false,
    })
    m.addControl(new NavigationControl({ visualizePitch: false }), 'top-right')
    addFoldedAttribution(m, 'bottom-right')
    m.on('load', () => setReady(true))
    m.on('click', () => onSelectRef.current(null))
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(el.current)
    map.current = m
    return () => {
      ro.disconnect()
      m.remove()
    }
  }, [])

  // A marker per space, framed so all of them show.
  const frame = () => {
    const m = map.current
    if (!m || !spots.length) return
    const bounds = new LngLatBounds()
    spots.forEach((s) => bounds.extend([s.location.lng, s.location.lat]))
    m.fitBounds(bounds, { padding: { top: 80, bottom: 50, left: 60, right: 70 }, maxZoom: 15, duration: 700 })
  }
  useEffect(() => {
    const m = map.current
    if (!m) return
    markers.current.forEach((mk) => mk.remove())
    markers.current.clear()
    spots.forEach((s) => {
      const mk = new Marker({ element: markerElement(s, (id) => onSelectRef.current(id)), anchor: 'bottom' })
        .setLngLat([s.location.lng, s.location.lat])
        .addTo(m)
      markers.current.set(s.id, mk)
    })
    frame()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots])

  // Highlight the chosen or hovered space.
  useEffect(() => {
    markers.current.forEach((mk, id) => {
      const node = mk.getElement()
      node.toggleAttribute('data-active', id === selectedId || id === hoveredId)
      node.style.zIndex = id === selectedId ? '3' : id === hoveredId ? '2' : ''
    })
  }, [selectedId, hoveredId, spots])

  // Fly to a chosen space; back to all of them when it's closed.
  const chosen = spots.find((s) => s.id === selectedId)
  useEffect(() => {
    const m = map.current
    if (!m) return
    if (chosen) m.flyTo({ center: [chosen.location.lng, chosen.location.lat], zoom: Math.max(m.getZoom(), 15), essential: true })
    else frame()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen])

  const changeView = (key) => {
    setView(key)
    map.current?.setStyle(MAP_STYLES[key])
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={el} className="h-full w-full" />
      <div
        role="radiogroup"
        aria-label="Map view"
        className="absolute top-3 left-3 inline-flex rounded-xl bg-white/95 p-1 shadow-lg ring-1 ring-brand-100 backdrop-blur"
      >
        {MAP_VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            role="radio"
            aria-checked={view === v.key}
            onClick={() => changeView(v.key)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold transition ${
              view === v.key ? 'bg-brand-600 text-white' : 'text-mist-600 hover:text-brand-700'
            }`}
          >
            <Icon name={v.icon} className="size-4" /> {v.label}
          </button>
        ))}
      </div>
      {!ready && <div className="absolute inset-0 grid place-items-center bg-brand-50 text-sm font-semibold text-mist-500">Loading map…</div>}
    </div>
  )
}
