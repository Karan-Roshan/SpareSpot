import { Map as MapLibre, NavigationControl } from 'maplibre-gl'
import { addFoldedAttribution } from '../../lib/mapControls.js'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { MAP_STYLES, MAP_VIEWS, circle } from '../../lib/mapStyles.js'
import Icon from '../Icon.jsx'

const WAIT_MS = 10000 // listen this long for a better reading
const GOOD_METRES = 30 // stop early once a reading is this accurate
const ROUGH_METRES = 300 // a reading less accurate than this doesn't move the pin

// Pin size by zoom: full size at street level (17+), shrinking smoothly to 40% at city level (10 and below).
const pinScale = (zoom) => (0.4 + 0.6 * Math.min(1, Math.max(0, (zoom - 10) / 7))).toFixed(3)

const zoomFor = (accuracy) => (accuracy <= 40 ? 18 : accuracy <= 120 ? 17 : 16)
const distanceText = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`)

/** Bounds centred on `centre` that still contain the whole of `feature` (so the pin stays in the middle). */
function boundsAround(centre, feature) {
  const ring = feature.geometry.coordinates[0]
  const lngs = ring.flatMap((c) => [c[0], 2 * centre.lng - c[0]])
  const lats = ring.flatMap((c) => [c[1], 2 * centre.lat - c[1]])
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ]
}

/** The "you are here" dot and a circle showing how far off it might be. */
function drawFix(m, fix) {
  const has = fix && fix.lat != null
  const data = {
    type: 'FeatureCollection',
    features: has ? [circle(fix, fix.accuracy), { type: 'Feature', geometry: { type: 'Point', coordinates: [fix.lng, fix.lat] }, properties: {} }] : [],
  }
  const src = m.getSource('me')
  if (src) return src.setData(data)
  m.addSource('me', { type: 'geojson', data })
  m.addLayer({ id: 'me-area', type: 'fill', source: 'me', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.12 } })
  m.addLayer({
    id: 'me-edge',
    type: 'line',
    source: 'me',
    filter: ['==', '$type', 'Polygon'],
    paint: { 'line-color': '#3b82f6', 'line-width': 1.5, 'line-opacity': 0.6 },
  })
  m.addLayer({
    id: 'me-dot',
    type: 'circle',
    source: 'me',
    filter: ['==', '$type', 'Point'],
    paint: { 'circle-radius': 7, 'circle-color': '#3b82f6', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 },
  })
}

/**
 * Drag the map so the fixed pin in the middle sits on the parking entrance.
 * Uses the same map and satellite views as Find parking.
 * `value` is { lat, lng }; `onChange` fires when the user stops dragging.
 * Set `readOnly` for a small preview.
 */
export default function PinMap({ value, zoom = 16, onChange, readOnly = false, className = '' }) {
  const el = useRef(null)
  const map = useRef(null)
  const onChangeRef = useRef(onChange)
  const [view, setView] = useState('map')
  const [ready, setReady] = useState(false)
  const [locating, setLocating] = useState(false)
  // The last "Use my location" result: { lat, lng, accuracy, tooRough?, pending? } or { error }
  const [fix, setFix] = useState(null)
  const watch = useRef(null)
  const pin = useRef(null)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  // Create the map once.
  useEffect(() => {
    const m = new MapLibre({
      container: el.current,
      style: MAP_STYLES.map,
      center: [value.lng, value.lat],
      zoom,
      maxZoom: 19.5,
      interactive: !readOnly,
      scrollZoom: false, // the page scrolls past the map; zoom with the buttons or a pinch
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: false,
    })
    m.touchZoomRotate?.disableRotation()
    if (!readOnly) m.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
    addFoldedAttribution(m, 'bottom-left')
    m.on('load', () => setReady(true))
    // Scale the pin with the zoom, every frame, without re-rendering React.
    const sizePin = () => pin.current?.style.setProperty('--pin-scale', pinScale(m.getZoom()))
    sizePin()
    m.on('zoom', sizePin)
    m.on('moveend', (e) => {
      if (!e.originalEvent && !e.byUser) return // only report moves the user made
      const c = m.getCenter()
      onChangeRef.current?.({ lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) })
    })
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(el.current)
    map.current = m
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Follow outside changes to the position (e.g. after looking up the PIN code), without fighting the user's drag.
  useEffect(() => {
    const m = map.current
    if (!m) return
    const c = m.getCenter()
    if (Math.abs(c.lat - value.lat) > 1e-5 || Math.abs(c.lng - value.lng) > 1e-5)
      m.jumpTo({ center: [value.lng, value.lat], zoom: Math.max(m.getZoom(), zoom) })
  }, [value.lat, value.lng, zoom])

  const changeView = (key) => {
    setView(key)
    map.current?.setStyle(MAP_STYLES[key])
  }

  // Stop watching the location when the map goes away.
  useEffect(
    () => () => {
      if (watch.current) {
        navigator.geolocation.clearWatch(watch.current.id)
        clearTimeout(watch.current.timer)
      }
    },
    [],
  )

  const stopWatching = () => {
    if (watch.current) {
      navigator.geolocation.clearWatch(watch.current.id)
      clearTimeout(watch.current.timer)
      watch.current = null
    }
    setLocating(false)
  }

  /**
   * Laptops and desktops have no GPS: the browser guesses from Wi-Fi or the internet connection,
   * which can be hundreds of metres or several km off, and the first reading is usually the worst.
   * So we keep listening for a few seconds, use the most accurate reading, show how sure it is
   * (a circle around a blue dot), and never move the pin on a reading too rough for an entrance.
   */
  const locateMe = () => {
    if (!navigator.geolocation) return setFix({ error: 'Your browser can’t share your location. Drag the map to your entrance instead.' })
    stopWatching()
    setLocating(true)
    setFix(null)
    let best = null
    const finish = () => {
      stopWatching()
      if (!best) return setFix({ error: 'We couldn’t find your location. Drag the map to your entrance instead.' })
      const { latitude: lat, longitude: lng, accuracy } = best.coords
      const tooRough = accuracy > ROUGH_METRES
      setFix({ lat, lng, accuracy, tooRough })
      if (!tooRough) map.current?.flyTo({ center: [lng, lat], zoom: zoomFor(accuracy) }, { byUser: true })
      else {
        // Zoom out until the uncertain area is in view, keeping the map (and so the pin) where it was.
        const m = map.current
        if (!m) return
        const c = m.getCenter()
        const cam = m.cameraForBounds(boundsAround({ lat: c.lat, lng: c.lng }, circle({ lat, lng }, accuracy)), { padding: 30 })
        m.easeTo({ center: c, zoom: Math.min(m.getZoom(), cam?.zoom ?? m.getZoom()) })
      }
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        if (best && pos.coords.accuracy >= best.coords.accuracy) return
        best = pos
        const { latitude: lat, longitude: lng, accuracy } = pos.coords
        setFix({ lat, lng, accuracy, pending: true })
        if (accuracy <= GOOD_METRES) finish() // GPS-quality: no need to wait any longer
      },
      (err) => {
        if (best) return finish()
        stopWatching()
        setFix({
          error:
            err.code === err.PERMISSION_DENIED
              ? 'Location is blocked for this site. Allow it in your browser’s address bar, or drag the map to your entrance.'
              : 'We couldn’t find your location. Drag the map to your entrance instead.',
        })
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: WAIT_MS },
    )
    watch.current = { id, timer: setTimeout(finish, WAIT_MS) }
  }

  // Draw the blue dot and its accuracy circle; again after a Map / Satellite switch clears layers.
  useEffect(() => {
    const m = map.current
    if (!m) return
    const draw = () => drawFix(m, fix)
    if (m.isStyleLoaded()) draw()
    m.on('style.load', draw)
    return () => m.off('style.load', draw)
  }, [fix, ready])

  return (
    <div className={`relative isolate overflow-hidden rounded-2xl ring-1 ring-brand-200 ${className}`}>
      {/* MapLibre makes this element position: relative, so size it with height/width, not inset. */}
      <div ref={el} className="h-full w-full" />

      {/* Fixed centre pin. Its tip marks the spot; it shrinks from the tip as you zoom out. */}
      <div
        ref={pin}
        className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-0"
        style={{ transform: 'scale(var(--pin-scale, 1))', transformOrigin: '0 0', transition: 'transform 80ms linear' }}
      >
        <div className="absolute bottom-[9px] left-0 -translate-x-1/2">
          <div
            className="grid size-11 place-items-center rounded-full rounded-br-none bg-gradient-to-br from-brand-400 to-brand-700 text-lg font-extrabold text-white shadow-lg ring-4 shadow-brand-900/40 ring-white"
            style={{ transform: 'rotate(45deg)' }}
          >
            <span style={{ transform: 'rotate(-45deg)' }}>P</span>
          </div>
        </div>
        <div className="absolute top-0 left-0 h-1.5 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-950/30 blur-[1px]" />
      </div>

      {!ready && <div className="absolute inset-0 z-20 grid place-items-center bg-brand-50 text-sm font-semibold text-mist-500">Loading map…</div>}

      {!readOnly && (
        <>
          {/* Map / Satellite switch, the same as Find parking */}
          <div
            role="radiogroup"
            aria-label="Map view"
            className="absolute top-3 left-3 z-30 inline-flex rounded-xl bg-white/95 p-1 shadow-lg ring-1 ring-brand-100 backdrop-blur"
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
          <button
            type="button"
            onClick={locateMe}
            className="absolute top-3 right-3 z-30 flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 text-sm font-bold text-brand-700 shadow-lg ring-1 ring-brand-100 backdrop-blur hover:bg-brand-50"
          >
            <Icon name="locate" className={`size-4 ${locating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{locating ? 'Finding you…' : 'Use my location'}</span>
          </button>
          <LocateStatus
            fix={fix}
            locating={locating}
            onUseAnyway={() => {
              map.current?.flyTo({ center: [fix.lng, fix.lat], zoom: 16 }, { byUser: true })
              setFix({ ...fix, tooRough: false })
            }}
            onClose={() => setFix(null)}
          />
        </>
      )}
    </div>
  )
}

/** The hint under the map, or what "Use my location" found and how far to trust it. */
function LocateStatus({ fix, locating, onUseAnyway, onClose }) {
  const box = 'absolute bottom-12 left-1/2 z-30 w-max max-w-[90%] -translate-x-1/2 rounded-2xl px-4 py-2 text-center text-xs font-bold shadow-md ring-1'
  if (locating)
    return (
      <p role="status" className={`${box} pointer-events-none bg-white/95 ring-brand-100`}>
        Finding your location{fix?.accuracy ? ` · accurate to about ${distanceText(fix.accuracy)} so far` : '…'}
      </p>
    )
  if (!fix) return <p className={`${box} pointer-events-none rounded-full bg-white/95 ring-brand-100`}>Drag the map to put the pin on your parking entrance</p>

  const close = (
    <button type="button" onClick={onClose} aria-label="Dismiss" className="ml-2 align-middle text-mist-400 hover:text-ink">
      ✕
    </button>
  )
  if (fix.error)
    return (
      <p role="alert" className={`${box} bg-amber-50 text-amber-900 ring-amber-200`}>
        {fix.error}
        {close}
      </p>
    )
  if (fix.tooRough)
    return (
      <div role="alert" className={`${box} max-w-[92%] bg-amber-50 text-amber-900 ring-amber-200`}>
        Your device can only place you within about {distanceText(fix.accuracy)} (the blue circle), so we left the pin where it was. Drag the map to your
        entrance.
        <button type="button" onClick={onUseAnyway} className="ml-2 underline hover:text-amber-700">
          Move pin to the blue dot anyway
        </button>
        {close}
      </div>
    )
  // Located successfully: the map has moved there, so no message is needed.
  return null
}
