import { GeolocateControl, LngLatBounds, Map as MapLibre, Marker, NavigationControl, Popup } from 'maplibre-gl'
import { addFoldedAttribution } from '../../lib/mapControls.js'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ratingTier } from '../../lib/rating.js'
import { MAP_STYLES, MAP_VIEWS, circle } from '../../lib/mapStyles.js'
import { RADII, priceLabel } from '../../lib/spotsApi.js'
import Icon from '../Icon.jsx'

const kmLabel = (m) => `${m / 1000} km`

/**
 * Adds the 5 km and 10 km circles: a light teal fill with a dashed outline.
 * Runs again after a style change (Map / Satellite), which clears layers.
 */
function addAreaCircles(m, center, radius) {
  if (m.getSource('area-10000')) return
  // Largest first, so the 5 km circle sits on top of the 10 km one.
  for (const r of [...RADII].reverse()) {
    m.addSource(`area-${r}`, { type: 'geojson', data: circle(center, r) })
    m.addLayer({ id: `area-${r}-fill`, type: 'fill', source: `area-${r}`, paint: { 'fill-color': '#58d6c4' } })
  }
  for (const r of [...RADII].reverse()) {
    m.addLayer({ id: `area-${r}-line`, type: 'line', source: `area-${r}`, paint: { 'line-dasharray': [2, 1.5] } })
  }
  styleAreaCircles(m, radius)
}
/** The chosen circle is tinted and outlined more strongly; the other stays faint. */
function styleAreaCircles(m, radius) {
  for (const r of RADII) {
    if (!m.getLayer(`area-${r}-fill`)) continue
    const active = r === radius
    m.setPaintProperty(`area-${r}-fill`, 'fill-opacity', active ? 0.16 : r > radius ? 0.1 : 0.08)
    m.setPaintProperty(`area-${r}-line`, 'line-color', active ? '#0d8079' : '#58d6c4')
    m.setPaintProperty(`area-${r}-line`, 'line-width', active ? 3 : 2)
  }
}
const labelAt = ({ lat, lng }, r) => [lng, lat + r / 111320]

const EMPTY_LINE = { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} }
/** Road route between the searched place and the chosen space: a white edge under a dashed teal line. */
function drawRoute(m, route) {
  if (!m.getSource('route')) {
    m.addSource('route', { type: 'geojson', data: EMPTY_LINE })
    const line = { type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' } }
    m.addLayer({ ...line, id: 'route-edge', paint: { 'line-color': '#ffffff', 'line-width': 9 } })
    m.addLayer({ ...line, id: 'route-line', paint: { 'line-color': '#0f6762', 'line-width': 5, 'line-dasharray': [1.2, 1.4] } })
  }
  m.getSource('route').setData(route ? { ...EMPTY_LINE, geometry: { type: 'LineString', coordinates: route.coordinates } } : EMPTY_LINE)
}

function markerElement(spot, onClick) {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'spot-marker'
  el.dataset.state = spot.available ? 'available' : 'booked'
  el.setAttribute('aria-label', `${spot.title}, ${spot.available ? 'available' : 'booked'}`)

  const pill = document.createElement('span')
  pill.className = 'spot-marker__pill'
  const dot = document.createElement('span')
  dot.className = `spot-marker__dot ${ratingTier(spot.rating).dot}`
  pill.append(dot)
  if (spot.available) {
    const { amount, unit } = priceLabel(spot)
    const small = document.createElement('small')
    small.textContent = unit
    pill.append(amount, small)
  } else {
    pill.append('Booked')
  }
  const tip = document.createElement('span')
  tip.className = 'spot-marker__tip'
  el.append(pill, tip)
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick(spot.id)
  })
  return el
}

/**
 * Map of parking spots. Available spots show their price; booked ones are greyed out.
 * Clicking a marker selects it, and `renderPopup(spot)` is drawn in a popup above it.
 */
export default function SpotsMap({
  center,
  spots,
  selectedId,
  hoveredId,
  onSelect,
  renderPopup,
  route,
  routeText,
  radius = RADII[0],
  onRadiusChange,
  className = '',
}) {
  const el = useRef(null)
  const map = useRef(null)
  const markers = useRef(new Map())
  const searchPin = useRef(null)
  const areaLabels = useRef(new Map())
  const centerRef = useRef(center)
  const radiusRef = useRef(radius)
  const onRadiusRef = useRef(onRadiusChange)
  const selectedRef = useRef(null)
  const routeRef = useRef({ route: null, text: '' })
  const routeTag = useRef(null)
  // True once the map style is in place. Tiles may still be loading; layers can be added anyway.
  const styleReady = useRef(false)
  const popup = useRef(null)
  const onSelectRef = useRef(onSelect)
  // Optional: without renderPopup, selecting a spot only zooms to it (details show elsewhere).
  const renderPopupRef = useRef(renderPopup)
  const [popupNode] = useState(() => document.createElement('div'))
  const [ready, setReady] = useState(false)
  const [view, setView] = useState('map')

  useEffect(() => {
    onSelectRef.current = onSelect
    renderPopupRef.current = renderPopup
    onRadiusRef.current = onRadiusChange
  }, [onSelect, renderPopup, onRadiusChange])

  // Create the map once.
  useEffect(() => {
    const m = new MapLibre({
      container: el.current,
      style: MAP_STYLES.map,
      maxZoom: 19.5,
      center: [center.lng, center.lat],
      zoom: 14,
      attributionControl: false,
      cooperativeGestures: false,
    })
    m.addControl(new NavigationControl({ visualizePitch: false }), 'top-right')
    m.addControl(new GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), 'top-right')
    addFoldedAttribution(m, 'bottom-right')
    // Clicking empty map closes an open space. With nothing open, clicking inside a circle picks that area.
    m.on('click', (e) => {
      if (e.originalEvent?.target?.closest?.('.maplibregl-popup')) return
      if (selectedRef.current) return onSelectRef.current(null)
      const c = centerRef.current
      const dLat = (e.lngLat.lat - c.lat) * 111320
      const dLng = (e.lngLat.lng - c.lng) * 111320 * Math.cos((c.lat * Math.PI) / 180)
      const hit = RADII.find((r) => Math.hypot(dLat, dLng) <= r)
      if (hit) onRadiusRef.current?.(hit)
    })
    m.on('load', () => setReady(true))
    m.on('style.load', () => {
      styleReady.current = true
      addAreaCircles(m, centerRef.current, radiusRef.current)
      showRoute() // the route sits above the circles
    })
    popup.current = new Popup({ closeButton: false, closeOnClick: false, offset: 30, maxWidth: 'none', className: 'spot-popup' }).setDOMContent(popupNode)

    const pinEl = document.createElement('div')
    pinEl.className = 'search-pin'
    pinEl.innerHTML = '<span class="search-pin__pulse"></span><span class="search-pin__dot"></span>'
    searchPin.current = new Marker({ element: pinEl }).setLngLat([center.lng, center.lat]).addTo(m)

    // "5 km" / "10 km" tags on top of each circle; clicking one picks that area.
    for (const r of RADII) {
      const labelEl = document.createElement('button')
      labelEl.type = 'button'
      labelEl.className = 'area-label'
      labelEl.textContent = kmLabel(r)
      labelEl.setAttribute('aria-label', `Show spaces within ${kmLabel(r)}`)
      labelEl.addEventListener('click', (e) => {
        e.stopPropagation()
        onRadiusRef.current?.(r)
      })
      areaLabels.current.set(r, new Marker({ element: labelEl }).setLngLat(labelAt(center, r)).addTo(m))
    }

    // Keep the canvas sized to its box (the list/map toggle on phones changes it).
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(el.current)
    map.current = m
    return () => {
      ro.disconnect()
      m.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // New search point: move there.
  useEffect(() => {
    const m = map.current
    if (!m) return
    const point = { lat: center.lat, lng: center.lng }
    centerRef.current = point
    searchPin.current?.setLngLat([point.lng, point.lat])
    for (const r of RADII) {
      areaLabels.current.get(r)?.setLngLat(labelAt(point, r))
      m.getSource(`area-${r}`)?.setData(circle(point, r))
    }
    m.flyTo({ center: [center.lng, center.lat], zoom: Math.max(m.getZoom(), 13.5), essential: true })
  }, [center.lat, center.lng])

  // Highlight the chosen circle and its label.
  useEffect(() => {
    radiusRef.current = radius
    if (map.current) styleAreaCircles(map.current, radius)
    areaLabels.current.forEach((mk, r) => {
      const node = mk.getElement()
      node.toggleAttribute('data-active', r === radius)
      node.setAttribute('aria-pressed', String(r === radius))
    })
  }, [radius])

  // Draw the spot markers and frame them.
  useEffect(() => {
    const m = map.current
    if (!m) return
    markers.current.forEach((mk) => mk.remove())
    markers.current.clear()
    spots.forEach((s) => {
      const mk = new Marker({ element: markerElement(s, (id) => onSelectRef.current(id)), anchor: 'bottom' })
        .setLngLat([s.approxLocation.lng, s.approxLocation.lat])
        .addTo(m)
      markers.current.set(s.id, mk)
    })
    // Frame the whole chosen circle (and its label above it).
    const dLng = radius / (111320 * Math.cos((center.lat * Math.PI) / 180))
    const dLat = radius / 111320
    const bounds = new LngLatBounds([center.lng - dLng, center.lat - dLat], [center.lng + dLng, center.lat + dLat])
    spots.forEach((s) => bounds.extend([s.approxLocation.lng, s.approxLocation.lat]))
    m.fitBounds(bounds, { padding: { top: 80, bottom: 40, left: 40, right: 60 }, maxZoom: 15.5, duration: 700 })
  }, [spots, center.lat, center.lng, radius])

  // Highlight the selected or hovered marker.
  useEffect(() => {
    markers.current.forEach((mk, id) => {
      const node = mk.getElement()
      node.toggleAttribute('data-active', id === selectedId || id === hoveredId)
      node.style.zIndex = id === selectedId ? '3' : id === hoveredId ? '2' : ''
    })
  }, [selectedId, hoveredId, spots])

  // Open the popup over the selected spot and pan so it fits.
  const selected = spots.find((s) => s.id === selectedId)
  useEffect(() => {
    selectedRef.current = selected
  }, [selected])
  useEffect(() => {
    const m = map.current
    if (!m || !popup.current) return
    if (!selected) {
      popup.current.remove()
      return
    }
    const at = [selected.approxLocation.lng, selected.approxLocation.lat]
    if (renderPopupRef.current) popup.current.setLngLat(at).addTo(m)
    // The map keeps its zoom and position when a space is chosen; only a popup (if used) needs room.
    if (renderPopupRef.current) m.panBy([0, -Math.min(180, m.getContainer().clientHeight / 3)], { duration: 500 })
  }, [selected])

  // Draw the road route and label it at its middle. With `centerOnRoute`, slide the map so the
  // route sits in the middle of the screen; the zoom level never changes.
  function showRoute(centerOnRoute = false) {
    const m = map.current
    const { route, text } = routeRef.current
    routeTag.current?.remove()
    routeTag.current = null
    if (!m || !styleReady.current) return // style.load will call this again
    drawRoute(m, route)
    if (!route?.coordinates.length) return
    const tag = document.createElement('div')
    tag.className = 'route-label'
    tag.textContent = text
    const mid = route.coordinates[Math.floor(route.coordinates.length / 2)]
    routeTag.current = new Marker({ element: tag }).setLngLat(mid).addTo(m)
    if (centerOnRoute) {
      const bounds = route.coordinates.reduce((b, c) => b.extend(c), new LngLatBounds(route.coordinates[0], route.coordinates[0]))
      m.easeTo({ center: bounds.getCenter(), zoom: m.getZoom(), duration: 600 })
    }
  }
  useEffect(() => {
    routeRef.current = { route: route ?? null, text: routeText }
    showRoute(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, routeText])

  const changeView = (key) => {
    setView(key)
    styleReady.current = false // layers are re-added on the next style.load
    map.current?.setStyle(MAP_STYLES[key])
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* MapLibre makes this element position: relative, so size it with height/width, not inset. */}
      <div ref={el} className="h-full w-full" />

      {/* Satellite / street map switch */}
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
      {/* Search area switch: the same as clicking a circle, and always on screen */}
      {onRadiusChange && (
        <div
          role="radiogroup"
          aria-label="Search area"
          className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-xl bg-white/95 p-1 shadow-lg ring-1 ring-brand-100 backdrop-blur"
        >
          <span className="px-2 text-xs font-bold text-mist-500">Within</span>
          {RADII.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={radius === r}
              onClick={() => onRadiusChange(r)}
              className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                radius === r ? 'bg-brand-600 text-white' : 'text-mist-600 hover:bg-brand-50 hover:text-brand-700'
              }`}
            >
              {kmLabel(r)}
            </button>
          ))}
        </div>
      )}
      {selected && renderPopup && createPortal(renderPopup(selected), popupNode)}
    </div>
  )
}
