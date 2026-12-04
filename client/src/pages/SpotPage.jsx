import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/useAuth.js'
import { isOwnSpot, OWN_SPACE_TEXT } from '../lib/ownership.js'
import SaveButton from '../components/SaveButton.jsx'
import SpaceImage from '../components/SpaceImage.jsx'
import SpotReviews from '../components/find/Reviews.jsx'
import PlaceSearch from '../components/PlaceSearch.jsx'
import { Modal } from '../components/rent-out/ui.jsx'
import { inr } from '../lib/earnings.js'
import { ACCESS_METHODS, VEHICLE_SIZES, cancellationText, openingHours } from '../lib/listingOptions.js'
import { geocodePlace } from '../lib/places.js'
import { fetchDrivingRoute } from '../lib/route.js'
import { sampleSpot } from '../lib/sampleSpots.js'
import { SPACE_TYPES } from '../lib/spaceTypes.js'
import { estimateTotal, fetchSpot, formatDistance, travelMode } from '../lib/spotsApi.js'

const timeFormat = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
const dateTimeFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
const upper = (s) => s.replace(/\b(am|pm)\b/, (m) => m.toUpperCase())
const time = (d) => upper(timeFormat.format(d))
const dateTime = (v) => upper(dateTimeFormat.format(new Date(v)))

/** "4h", "1 day 3h", "2 days" */
function durationLabel(hours) {
  const h = Math.ceil(hours)
  const days = Math.floor(h / 24)
  const rest = h % 24
  if (!days) return `${h}h`
  return `${days} day${days > 1 ? 's' : ''}${rest ? ` ${rest}h` : ''}`
}
// Short names for the page title, e.g. "Basement parking in HSR Layout, 560102".
const SHORT_TYPE = {
  society: 'Society parking',
  basement: 'Basement parking',
  driveway: 'Driveway',
  garage: 'Private garage',
  office: 'Office parking',
  plot: 'Private lot',
  shop: 'Shop-front parking',
}
const bookingsLabel = (n) => (n >= 1000 ? '1,000+ bookings' : n >= 100 ? `${Math.floor(n / 100) * 100}+ bookings` : `${n} booking${n === 1 ? '' : 's'}`)

/** Full page for one parking space: photos, journey, ratings, rules, hours, prices and reserve. */
export default function SpotPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const from = params.get('from')
  const until = params.get('until')
  const hours = from && until ? (new Date(until) - new Date(from)) / 3600000 : 0
  const searched = useMemo(() => {
    const lat = Number(params.get('lat'))
    const lng = Number(params.get('lng'))
    return params.get('lat') && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, label: params.get('q') || 'Your search' } : null
  }, [params])

  // Sample spaces (local development only) are rebuilt from the search point; real ones come from the API.
  const isSample = id.startsWith('sample-')
  const sample = useMemo(() => {
    if (!isSample) return null
    const spot = searched && sampleSpot(id, searched, searched.label.split(',')[0].trim())
    return spot ? { status: 'ready', spot } : { status: 'missing', spot: null }
  }, [id, isSample, searched])

  const [fetched, setFetched] = useState({ key: null, status: 'loading', spot: null })
  const fetchKey = `${id}|${from}|${until}`
  useEffect(() => {
    if (isSample) return
    const ctrl = new AbortController()
    fetchSpot(id, { from, to: until }, ctrl.signal)
      .then((spot) => setFetched({ key: fetchKey, status: 'ready', spot }))
      .catch((err) => !ctrl.signal.aborted && setFetched({ key: fetchKey, status: err.status === 404 || err.status === 400 ? 'missing' : 'error', spot: null }))
    return () => ctrl.abort()
  }, [id, from, until, isSample, fetchKey])
  const state = sample ?? (fetched.key === fetchKey ? fetched : { status: 'loading', spot: null })

  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/search'))

  if (state.status === 'loading') {
    return (
      <p className="font-body grid min-h-[50dvh] place-items-center text-mist-500">
        <span className="flex items-center gap-2">
          <Icon name="spinner" className="size-5 animate-spin text-brand-500" /> Loading space…
        </span>
      </p>
    )
  }
  if (!state.spot) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <Icon name="alert" className="mx-auto size-8 text-mist-400" />
        <h1 className="mt-3 text-lg font-extrabold">{state.status === 'missing' ? 'This space isn’t available' : 'We couldn’t load this space'}</h1>
        <p className="font-body mt-1 text-sm text-mist-500">
          {state.status === 'missing' ? 'It may have been removed by its host.' : 'Please check your connection and try again.'}
        </p>
        <button type="button" onClick={back} className="btn-primary mt-5 rounded-xl px-5 py-2.5 font-bold">
          Back to results
        </button>
      </div>
    )
  }
  return <SpotDetails spot={state.spot} from={from} until={until} hours={hours} searched={searched} onBack={back} />
}

function SpotDetails({ spot, from, until, hours, searched, onBack }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const type = SPACE_TYPES.find((t) => t.id === spot.spaceType)
  const size = VEHICLE_SIZES.find((v) => v.id === spot.vehicleSize)
  const gate = ACCESS_METHODS.find((a) => a.id === spot.accessMethod)
  const mode = travelMode(spot.type)
  const total = estimateTotal(spot, hours)
  const photos = spot.photos?.length ? spot.photos : spot.cover ? [spot.cover] : []
  const mine = isOwnSpot(spot, user)
  const available = spot.available !== false && !mine
  const cancel = cancellationText(spot.cancellation, from)
  const bookUrl = `/spots/${spot.id}/book?${new URLSearchParams({ ...(from && { from }), ...(until && { until }) })}`
  const monthlyUrl = `/spots/${spot.id}/book?${new URLSearchParams({ type: 'monthly' })}`
  const place = [spot.area, spot.district].filter(Boolean).join(', ')

  // Journey: starting point (the searched place until the driver changes it) and the road route from there.
  const [start, setStart] = useState(searched)
  const [routed, setRouted] = useState({ key: null, route: null })
  const startKey = start ? `${start.lat},${start.lng}` : null
  useEffect(() => {
    if (!start) return
    const ctrl = new AbortController()
    fetchDrivingRoute(start, spot.approxLocation, spot.type, ctrl.signal)
      .then((route) => setRouted({ key: `${start.lat},${start.lng}`, route }))
      .catch(() => {})
    return () => ctrl.abort()
  }, [start, spot.approxLocation, spot.type])
  const route = routed.key === startKey ? routed.route : null

  return (
    <div className="pb-24 lg:pb-0">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-50"
      >
        <Icon name="back" className="size-4" /> Back to results
      </button>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Header spot={spot} type={type} />
          <Summary hours={hours} total={total} spot={spot} start={start} route={route} mode={mode} />
          <Gallery photos={photos} spot={spot} />
          <Journey spot={spot} from={from} start={start} onStart={setStart} route={route} mode={mode} />
          <Ratings spot={spot} />
          <GoodToKnow spot={spot} size={size} gate={gate} />
          <About spot={spot} place={place} />
          <Hours spot={spot} />
          <Prices spot={spot} hours={hours} total={total} />
          <Monthly spot={spot} url={monthlyUrl} />
          <Confidence />
        </div>

        {/* Reserve: a card beside the details on wide screens, a bar along the bottom on phones */}
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <ReserveCard spot={spot} from={from} until={until} total={total} available={available} mine={mine} cancel={cancel} onReserve={() => navigate(bookUrl)} />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-100 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight font-extrabold text-ink">{total != null ? inr(total) : priceFrom(spot)}</p>
            <p className="truncate text-xs text-mist-500">{mine ? 'This is your space' : available ? (cancel ?? 'Total price') : 'Booked for your time'}</p>
          </div>
          {available ? (
            <button type="button" onClick={() => navigate(bookUrl)} className="btn-primary shrink-0 rounded-xl px-5 py-3 font-bold">
              Reserve
            </button>
          ) : (
            <span className="shrink-0 rounded-xl bg-mist-100 px-4 py-3 text-sm font-bold text-mist-500">{mine ? 'Your space' : 'Booked'}</span>
          )}
        </div>
      </div>
    </div>
  )
}

const priceFrom = (spot) =>
  spot.pricePerHour
    ? `${inr(spot.pricePerHour)}/hr`
    : spot.pricePerDay
      ? `${inr(spot.pricePerDay)}/day`
      : spot.pricePerMonth
        ? `${inr(spot.pricePerMonth)}/mo`
        : '—'

function Stars({ rating, className = 'size-4' }) {
  return (
    <span className="inline-flex text-accent-500" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" className={`${className} ${i <= Math.round(rating) ? '' : 'text-mist-200'}`} />
      ))}
    </span>
  )
}

function Header({ spot, type }) {
  const badges = [
    { icon: 'bolt', text: 'Instant booking' },
    { icon: type?.icon ?? 'parking', text: type?.label ?? 'Parking space' },
    spot.covered && { icon: 'roof', text: 'Covered' },
    spot.evShare && { icon: 'bolt', text: 'EV charging' },
  ].filter(Boolean)
  return (
    <header>
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {SHORT_TYPE[spot.spaceType] ?? 'Parking'} in {spot.area || spot.district}
          {spot.pincode ? `, ${spot.pincode}` : ''}
        </h1>
        <SaveButton spot={spot} variant="plain" className="shrink-0" />
      </div>
      {spot.hostName && <p className="font-body mt-1 text-sm text-mist-500">Managed by {spot.hostName}</p>}
      <ul className="mt-3 flex flex-wrap gap-2">
        {badges.map((b) => (
          <li
            key={b.text}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800 ring-1 ring-brand-100"
          >
            <Icon name={b.icon} className="size-3.5" /> {b.text}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {spot.rating != null ? (
          <span className="flex items-center gap-1.5">
            <Stars rating={spot.rating} />
            <span className="font-bold text-ink">{spot.rating.toFixed(1)}</span>
            <span className="text-mist-500">({spot.reviewCount})</span>
          </span>
        ) : (
          <span className="rounded-lg bg-accent-100 px-2 py-0.5 text-xs font-bold text-accent-800">New on SpareSpot</span>
        )}
        {spot.bookingCount > 0 && <span className="font-semibold text-mist-600">{bookingsLabel(spot.bookingCount)}</span>}
      </div>
    </header>
  )
}

function Summary({ hours, total, spot, start, route, mode }) {
  // Only the road route's time (same as "Plan your journey"). While it loads we show "…", not an estimate
  // that would then change; if the route service is down the fallback is marked "≈".
  const mins = route ? Math.max(1, Math.round(route.duration / 60)) : null
  const tiles = [
    { label: 'Total duration', value: hours > 0 ? durationLabel(hours) : '—' },
    { label: 'Total price', value: total != null ? inr(total) : priceFrom(spot) },
    {
      label: start ? `${mode.verb} from ${start.label.split(',')[0]}` : `${mode.verb} time`,
      value: mins != null ? `${route.exact ? '' : '≈ '}${mins} min${mins === 1 ? '' : 's'}` : start ? '…' : '—',
    },
  ]
  return (
    <dl className="grid grid-cols-3 gap-2 sm:gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="card px-3 py-3 text-center sm:px-4">
          <dd className="text-lg font-extrabold text-brand-800 sm:text-2xl">{t.value}</dd>
          <dt className="mt-0.5 truncate text-[11px] font-semibold text-mist-500 first-letter:uppercase sm:text-xs">{t.label}</dt>
        </div>
      ))}
    </dl>
  )
}

/** Photos in a row that scrolls left to right: one photo fills the whole box at a time, with arrows and dots. */
function Gallery({ photos, spot }) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const trackRef = useRef(null)
  if (!photos.length) {
    // No photos yet: a drawing of this kind of space instead
    return (
      <div className="relative overflow-hidden rounded-3xl ring-1 ring-brand-100">
        <SpaceImage spot={spot} className="block h-48 w-full sm:h-64" />
        <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-mist-600 shadow-sm">No photos yet</span>
      </div>
    )
  }
  // Photos keep their own width (full height, natural width), so move by each photo's position, not by pages.
  const goTo = (i) => {
    const el = trackRef.current
    const photo = el?.children[i]
    if (photo) el.scrollTo({ left: photo.offsetLeft - el.offsetLeft, behavior: 'smooth' })
  }
  const onScroll = () => {
    const el = trackRef.current
    if (!el) return
    // At the far right the last photos can't reach the left edge, so count that as the last one.
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) return setIndex(photos.length - 1)
    const lefts = [...el.children].map((c) => Math.abs(c.offsetLeft - el.offsetLeft - el.scrollLeft))
    setIndex(lefts.indexOf(Math.min(...lefts)))
  }
  const arrow =
    'absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-brand-800 shadow-md hover:bg-white disabled:opacity-0'
  return (
    <>
      <div className="relative h-56 overflow-hidden rounded-3xl sm:h-80">
        {/* Each photo fills the full height at its natural width; the next one follows right after it. */}
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="no-scrollbar flex h-full snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth"
          aria-label="Photos"
        >
          {photos.map((src, i) => (
            <img
              key={i}
              src={src}
              alt={i === 0 ? 'Parking space' : `Parking space photo ${i + 1}`}
              className="block h-full w-auto max-w-none shrink-0 snap-start rounded-2xl bg-brand-50"
            />
          ))}
        </div>
        {photos.length > 1 && (
          <>
            <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => goTo(index - 1)} className={`${arrow} left-3`}>
              <Icon name="chevronLeft" className="size-5" />
            </button>
            <button type="button" aria-label="Next photo" disabled={index >= photos.length - 1} onClick={() => goTo(index + 1)} className={`${arrow} right-3`}>
              <Icon name="chevronRight" className="size-5" />
            </button>
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
              {photos.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Photo ${i + 1}`}
                  aria-current={i === index}
                  onClick={() => goTo(i)}
                  className={`h-2 rounded-full shadow transition-all ${i === index ? 'w-5 bg-white' : 'w-2 bg-white/60'}`}
                />
              ))}
            </div>
          </>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-sm font-bold text-brand-800 shadow-md hover:bg-white"
        >
          <Icon name="image" className="size-4" /> {index + 1} / {photos.length}
        </button>
      </div>
      <Modal open={open} title={`Photos (${photos.length})`} onClose={() => setOpen(false)}>
        <div className="space-y-3">
          {photos.map((src, i) => (
            <img key={i} src={src} alt={`Parking space photo ${i + 1}`} className="w-full rounded-2xl" />
          ))}
        </div>
      </Modal>
    </>
  )
}

function Section({ title, icon, children, className = '' }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
        {icon && <Icon name={icon} className="size-5 text-brand-500" />}
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Starting point → drive (or ride) → this space, with a "leave by" time for the booking start. */
function Journey({ spot, from, start, onStart: setStart, route, mode }) {
  const [startText, setStartText] = useState(start?.label ?? '')
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')

  const pick = async (item) => {
    setError('')
    if (!item) return
    if (Number.isFinite(item.lat) && Number.isFinite(item.lng)) return setStart({ lat: item.lat, lng: item.lng, label: item.title ?? item.value })
    const hit = await geocodePlace(item.value).catch(() => null)
    if (hit) setStart(hit)
    else setError('We couldn’t find that place. Try a nearby landmark or pincode.')
  }
  const useMyLocation = () => {
    if (!navigator.geolocation) return setError('Your browser can’t share its location.')
    setLocating(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false)
        setStartText('Your location')
        setStart({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'Your location' })
      },
      () => {
        setLocating(false)
        setError('Location is turned off. Type your starting point instead.')
      },
      { timeout: 8000 },
    )
  }

  const mins = route ? Math.max(1, Math.round(route.duration / 60)) : null
  const leaveBy = mins && from ? new Date(new Date(from).getTime() - mins * 60000) : null

  return (
    <Section title="Plan your journey" icon="map">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <PlaceSearch label="Starting from" required={false} value={startText} onChange={setStartText} onSelect={pick} />
        </div>
        <button
          type="button"
          onClick={useMyLocation}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-50 px-4 py-3 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100"
        >
          <Icon name={locating ? 'spinner' : 'locate'} className={`size-4 ${locating ? 'animate-spin' : ''}`} /> Use my location
        </button>
      </div>
      {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}

      <ol className="mt-5 space-y-0">
        <Stop icon="pin" title="Your starting point" text={start?.label ?? 'Add a starting point to get the drive time'} />
        <li className="ml-[1.1rem] flex items-center gap-3 border-l-2 border-dashed border-brand-200 py-3 pl-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-800 ring-1 ring-brand-100">
            <Icon name={mode.icon} className="size-4" />
            {!start
              ? `${mode.label} time`
              : route
                ? `${mins} min ${mode.verb} · ${route.exact ? '' : '≈ '}${formatDistance(route.distance)}`
                : 'Working out the route…'}
          </span>
        </li>
        <Stop icon="parking" title="This space" text={[spot.area, spot.district, spot.pincode].filter(Boolean).join(', ')} strong />
      </ol>

      {leaveBy && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-accent-50 px-3 py-2.5 text-sm font-semibold text-accent-900 ring-1 ring-accent-200">
          <Icon name="clock" className="size-4 shrink-0" /> Leave by {time(leaveBy)} to arrive at {time(new Date(from))}
        </p>
      )}
      <p className="font-body mt-3 text-xs text-mist-500">Times are estimates for city traffic and may change. The exact address is shared once you book.</p>
    </Section>
  )
}

function Stop({ icon, title, text, strong }) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full ${strong ? 'bg-gradient-to-br from-brand-400 to-brand-700 text-white' : 'bg-white text-brand-600 ring-2 ring-brand-200'}`}
      >
        <Icon name={icon} className="size-4" />
      </span>
      <span className="min-w-0 pt-0.5">
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="font-body block truncate text-sm text-mist-500">{text}</span>
      </span>
    </li>
  )
}

function Ratings({ spot }) {
  return (
    <Section title="Ratings and reviews" icon="star">
      <SpotReviews spot={spot} limit={2} />
    </Section>
  )
}

function GoodToKnow({ spot, size, gate }) {
  const items = [
    spot.multiEntry === false
      ? { icon: 'lock', title: 'Single entry', text: 'Once you drive out, your booking ends' }
      : { icon: 'arrow', title: 'Multi-entry / exit', text: 'Come and go as often as you like during your booking' },
    size && { icon: size.icon, title: `Fits up to: ${size.label}`, text: size.hint },
    spot.covered
      ? { icon: 'roof', title: 'Covered parking', text: 'Protected from sun and rain' }
      : { icon: 'sun', title: 'Open-air parking', text: 'Not covered' },
    spot.evShare && { icon: 'bolt', title: 'EV charging', text: 'Host’s charger available to use' },
    gate && { icon: gate.icon, title: gate.label, text: gate.hint },
  ].filter(Boolean)
  return (
    <Section title="Good to know" icon="info">
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((a) => (
          <li key={a.title} className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <Icon name={a.icon} className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink">{a.title}</span>
              <span className="font-body block text-xs text-mist-500">{a.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function About({ spot, place }) {
  if (!spot.description && !spot.nearby?.length) return null
  return (
    <Section title="About this space" icon="parking">
      {spot.description && <p className="font-body text-[15px] leading-relaxed whitespace-pre-line text-mist-700">{spot.description}</p>}
      {spot.nearby?.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-bold text-ink">Close to</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {spot.nearby.map((n) => (
              <li
                key={n}
                className="inline-flex items-center gap-1.5 rounded-full bg-mist-50 px-3 py-1 text-sm font-semibold text-mist-700 ring-1 ring-mist-200"
              >
                <Icon name="pin" className="size-3.5 text-brand-500" /> {n}
              </li>
            ))}
          </ul>
        </div>
      )}
      {place && (
        <p className="font-body mt-4 text-xs text-mist-500">In {place}. The exact address, spot number and entry instructions are shared once you book.</p>
      )}
    </Section>
  )
}

function Hours({ spot }) {
  const rows = openingHours(spot.availability?.windows)
  if (!rows.length) return null
  return (
    <Section title="Opening hours" icon="clock">
      <dl className="divide-y divide-brand-50">
        {rows.map((r) => (
          <div key={r.days} className="flex justify-between gap-4 py-2 text-sm first:pt-0 last:pb-0">
            <dt className="font-semibold text-ink">{r.days}</dt>
            <dd className="text-right text-mist-600">{r.hours}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

function Prices({ spot, hours, total }) {
  const rows = [
    ['Per hour', spot.pricePerHour],
    ['Per day (24 hours)', spot.pricePerDay],
    ['Per month', spot.pricePerMonth],
  ].filter(([, v]) => v)
  return (
    <Section title="Prices" icon="rupee">
      <dl className="divide-y divide-brand-50">
        {rows.map(([label, v]) => (
          <div key={label} className="flex justify-between py-2 text-sm first:pt-0">
            <dt className="text-mist-600">{label}</dt>
            <dd className="font-bold text-ink">{inr(v)}</dd>
          </div>
        ))}
      </dl>
      {total != null && (
        <p className="mt-3 flex justify-between rounded-xl bg-brand-50 px-3 py-2.5 text-sm">
          <span className="font-semibold text-brand-900">Your {durationLabel(hours)}</span>
          <span className="font-extrabold text-brand-800">{inr(total)}</span>
        </p>
      )}
      <p className="font-body mt-2 text-xs text-mist-500">You pay the hourly rate for each hour you book, plus a ₹10 booking fee.</p>
    </Section>
  )
}

function Monthly({ spot, url }) {
  if (!spot.pricePerMonth || spot.bookingType === 'standard') return null
  const saving = spot.pricePerDay ? Math.round((1 - spot.pricePerMonth / (spot.pricePerDay * 30)) * 100) : 0
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 p-6 text-white shadow-xl shadow-brand-900/20">
      <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-brand-400/25 blur-3xl" />
      <div className="relative">
        <p className="text-xs font-bold tracking-wide text-accent-300 uppercase">Monthly booking available</p>
        <h2 className="mt-1 text-2xl font-extrabold">{saving > 0 ? `Save up to ${saving}%` : 'Park here every day'}</h2>
        <ul className="font-body mt-3 space-y-1.5 text-sm text-brand-100">
          {[
            'The same space every day of the month',
            'Guaranteed access, no daily booking',
            saving > 0 && `Cheaper than ${spot.pricePerDay ? `${inr(spot.pricePerDay)} a day` : 'booking daily'}`,
          ]
            .filter(Boolean)
            .map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Icon name="check" className="size-4 text-accent-300" /> {t}
              </li>
            ))}
        </ul>
        <Link to={url} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent-400 px-5 py-3 font-bold text-brand-950 hover:bg-accent-300">
          Book monthly from {inr(spot.pricePerMonth)} <Icon name="arrow" className="size-4" />
        </Link>
      </div>
    </section>
  )
}

function Confidence() {
  const points = [
    { icon: 'badge', title: 'Hosts with permission', text: 'Every host confirms they have permission to rent out their space.' },
    { icon: 'ticket', title: 'Booking code at the gate', text: 'Show your code to the guard or host, no cash needed.' },
    { icon: 'shield', title: 'Help if something goes wrong', text: 'If the space isn’t available when you arrive, we’ll help you sort it out.' },
  ]
  return (
    <Section title="Book with confidence" icon="shield">
      <ul className="grid gap-4 sm:grid-cols-3">
        {points.map((p) => (
          <li key={p.title}>
            <Icon name={p.icon} className="size-6 text-brand-500" />
            <p className="mt-2 text-sm font-bold text-ink">{p.title}</p>
            <p className="font-body text-xs text-mist-500">{p.text}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function ReserveCard({ spot, from, until, total, available, mine, cancel, onReserve }) {
  return (
    <div className="card overflow-hidden">
      <div className="bg-gradient-to-br from-brand-50 to-white p-5">
        <p className="text-xs font-semibold text-mist-500">{total != null ? 'Total price' : 'From'}</p>
        <p className="text-3xl font-extrabold text-brand-800">{total != null ? inr(total) : priceFrom(spot)}</p>
      </div>
      <div className="space-y-4 p-5 pt-3">
        {from && until && (
          <p
            aria-label={`From ${dateTime(from)} until ${dateTime(until)}`}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-mist-50 px-2.5 py-2.5 text-[13px] font-bold whitespace-nowrap text-ink ring-1 ring-mist-100"
          >
            <Icon name="calendar" className="size-4 shrink-0 text-brand-500" />
            {dateTime(from)}
            <Icon name="arrow" className="size-3.5 shrink-0 text-mist-400" />
            {dateTime(until)}
          </p>
        )}
        {available ? (
          <button type="button" onClick={onReserve} className="btn-primary w-full rounded-xl py-3.5 text-base font-bold">
            Reserve{total != null ? ` for ${inr(total)}` : ''}
          </button>
        ) : mine ? (
          <p className="font-body flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800 ring-1 ring-brand-100">
            <Icon name="home" className="mt-0.5 size-4 shrink-0" /> {OWN_SPACE_TEXT}
          </p>
        ) : (
          <p className="flex items-center justify-center gap-1.5 rounded-xl bg-mist-100 py-3.5 text-sm font-bold text-mist-500">
            <Icon name="lock" className="size-4" /> Booked for your time
          </p>
        )}
        {cancel && available && (
          <p className={`flex items-start gap-2 text-sm ${cancel.startsWith('Free') ? 'text-emerald-700' : 'text-mist-600'}`}>
            <Icon name={cancel.startsWith('Free') ? 'check' : 'info'} className="mt-0.5 size-4 shrink-0" /> {cancel}
          </p>
        )}
        <p className="font-body flex items-start gap-2 text-xs text-mist-500">
          <Icon name="lock" className="mt-0.5 size-3.5 shrink-0 text-brand-500" /> The exact address, spot number and gate code are shared once you book.
        </p>
      </div>
    </div>
  )
}
