import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../context/useAuth.js'
import { isOwnSpot } from '../../lib/ownership.js'
import { Link } from 'react-router-dom'
import { inr } from '../../lib/earnings.js'
import { ACCESS_METHODS, VEHICLE_SIZES } from '../../lib/listingOptions.js'
import { ratingTier } from '../../lib/rating.js'
import { SPACE_TYPES } from '../../lib/spaceTypes.js'
import { bookingQuote, formatDistance, spotTravel, travelMode } from '../../lib/spotsApi.js'
import Icon from '../Icon.jsx'
import RatingPill from '../RatingPill.jsx'
import SaveButton from '../SaveButton.jsx'
import SpaceImage from '../SpaceImage.jsx'
import SpotReviews from './Reviews.jsx'

/** The heading for a space: just its location, e.g. "Connaught Place". */
const placeName = (spot) => spot.area || spot.district || spot.title

const spaceType = (id) => SPACE_TYPES.find((s) => s.id === id)
const vehicle = (id) => VEHICLE_SIZES.find((v) => v.id === id)
const access = (id) => ACCESS_METHODS.find((a) => a.id === id)

/** Rating pill in the shade of its tier. `size="lg"` adds the tier name and review count. */
export function RatingBadge({ rating, reviews, size = 'sm' }) {
  const tier = ratingTier(rating)
  if (rating == null) {
    return null
  }
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold ${tier.badge}`}>
        {rating.toFixed(1)}
        <Icon name="star" className="size-3.5" />
      </span>
      {size === 'lg' && (
        <span className="text-xs font-semibold text-mist-600">
          {tier.label}
          {reviews ? <span className="font-body font-normal text-mist-500"> · {reviews} reviews</span> : null}
        </span>
      )}
    </span>
  )
}

export function StatusPill({ available, className = '' }) {
  return available ? (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 ${className}`}
    >
      <span className="size-1.5 rounded-full bg-emerald-500" /> Available
    </span>
  ) : (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-mist-100 px-2.5 py-1 text-xs font-bold text-mist-600 ring-1 ring-mist-200 ${className}`}>
      <Icon name="lock" className="size-3" /> Booked
    </span>
  )
}

const whenFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
const when = (v) => whenFormat.format(new Date(v)).replace(/\b(am|pm)\b/, (m) => m.toUpperCase())

/** Full details of one space, shown in the panel beside the map when its marker or card is clicked. */
export function SpotDetailPanel({ spot, hours, months, from, until, onBack, onReserve, detailsUrl }) {
  const travel = spotTravel(spot)
  const type = spaceType(spot.spaceType)
  const size = vehicle(spot.vehicleSize)
  const gate = access(spot.accessMethod)
  const quote = bookingQuote(spot, { hours, months })
  const total = quote?.total ?? null
  const mine = isOwnSpot(spot, useAuth().user)
  const tier = ratingTier(spot.rating)
  const { lat, lng } = spot.approxLocation

  const about = [
    type && { icon: type.icon, title: type.label, text: type.hint },
    size && { icon: size.icon, title: `Fits up to: ${size.label}`, text: size.hint },
    spot.covered
      ? { icon: 'roof', title: 'Covered parking', text: 'Protected from sun and rain' }
      : { icon: 'sun', title: 'Open-air parking', text: 'Not covered' },
    spot.evShare && { icon: 'bolt', title: 'EV charging', text: 'Charger available to use' },
    gate && { icon: gate.icon, title: gate.label, text: gate.hint },
  ].filter(Boolean)

  return (
    <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-brand-100">
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {/* Header */}
        <div className="relative h-40 bg-gradient-to-br from-brand-400 via-brand-600 to-brand-800">
          {spot.cover ? (
            <img src={spot.cover} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="grid h-full place-items-center text-white/90">
              <Icon name={type?.icon ?? 'parking'} className="size-14" />
            </span>
          )}
          <button
            type="button"
            onClick={onBack}
            className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-sm font-bold text-brand-800 shadow-sm hover:bg-white"
          >
            <Icon name="back" className="size-4" /> All spaces
          </button>
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <StatusPill available={spot.available} className="shadow-sm" />
            <SaveButton spot={spot} />
          </div>
        </div>

        <div className="space-y-5 p-5">
          {/* Title */}
          <div>
            <h2 className="text-xl font-extrabold text-ink">{placeName(spot)}</h2>
            <p className="font-body mt-0.5 text-sm text-mist-600">{[spot.district, spot.state].filter((v) => v && v !== placeName(spot)).join(', ')}</p>
            {spot.hostName && (
              <p className="font-body mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mist-500">
                Managed by {spot.hostName}
                <VerifiedBadges spot={spot} />
              </p>
            )}
            <FeatureTags spot={spot} className="mt-3" />
          </div>

          {/* Rating, shaded by tier */}
          <div className={`flex items-center justify-between rounded-xl px-3 py-2.5 ring-1 ${tier.soft}`}>
            <RatingBadge rating={spot.rating} reviews={spot.reviewCount} size="lg" />
            {spot.rating == null && <span className="font-body text-xs">No reviews yet</span>}
          </div>

          {/* Quick facts */}
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              // By road, for this space's vehicle: the same numbers as on its card (fetched with the search).
              [travelMode(spot.type).label, `${travel.exact ? '' : '≈ '}${travel.minutes} min`],
              ['Distance', `${travel.exact ? '' : '≈ '}${formatDistance(travel.distance)}`],
              ['Spaces', spot.count ?? 1],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-mist-50 py-2.5 ring-1 ring-mist-100">
                <dt className="text-[11px] font-semibold text-mist-500">{label}</dt>
                <dd className="font-extrabold text-ink">{value}</dd>
              </div>
            ))}
          </dl>

          {/* About */}
          <section>
            <h3 className="text-sm font-bold text-ink">About this space</h3>
            <ul className="mt-2 space-y-2.5">
              {about.map((a) => (
                <li key={a.title} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                    <Icon name={a.icon} className="size-4.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{a.title}</span>
                    {a.text && <span className="font-body block text-xs text-mist-500">{a.text}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Latest reviews */}
          <section>
            <h3 className="text-sm font-bold text-ink">Reviews</h3>
            <div className="mt-2">
              <SpotReviews spot={spot} limit={2} compact />
            </div>
          </section>

          {/* Prices */}
          <section>
            <h3 className="text-sm font-bold text-ink">Prices</h3>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[
                ['hour', spot.pricePerHour],
                ['day', spot.pricePerDay],
                ['month', spot.pricePerMonth],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-brand-50/70 py-2.5">
                  <dt className="text-[11px] font-semibold text-mist-500">Per {label}</dt>
                  <dd className="font-extrabold text-brand-800">{value ? inr(value) : '—'}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Your time */}
          <section className="rounded-xl bg-mist-50 p-3 ring-1 ring-mist-100">
            <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Icon name="calendar" className="size-4 text-brand-500" /> Your booking
            </p>
            <p className="font-body mt-1 text-sm text-mist-600">
              {when(from)} – {when(until)}
            </p>
            {quote ? (
              // Price worked out as a small sum: rate × time = total
              <div className="mt-3 flex items-stretch gap-1.5" aria-label={`${inr(quote.rate)}${quote.per} × ${quote.qty} ${quote.unit} = ${inr(quote.total)}`}>
                <span className="flex flex-1 flex-col items-center justify-center rounded-xl bg-white px-2 py-2 ring-1 ring-mist-200">
                  <span className="text-base font-extrabold text-ink">{inr(quote.rate)}</span>
                  <span className="font-body text-[11px] text-mist-500">
                    per {quote.per.slice(1) === 'hr' ? 'hour' : quote.per.slice(1) === 'mo' ? 'month' : 'day'}
                  </span>
                </span>
                <span className="grid place-items-center text-lg font-bold text-mist-400" aria-hidden="true">
                  ×
                </span>
                <span className="flex flex-1 flex-col items-center justify-center rounded-xl bg-white px-2 py-2 ring-1 ring-mist-200">
                  <span className="text-base font-extrabold text-ink">{quote.qty}</span>
                  <span className="font-body text-[11px] text-mist-500">{quote.unit}</span>
                </span>
                <span className="grid place-items-center text-lg font-bold text-mist-400" aria-hidden="true">
                  =
                </span>
                <span className="btn-primary flex flex-[1.3] flex-col items-center justify-center rounded-xl px-2 py-2">
                  <span className="text-lg leading-tight font-extrabold">{inr(quote.total)}</span>
                  <span className="text-[11px] font-semibold text-brand-50/90">total</span>
                </span>
              </div>
            ) : (
              <p className="font-body mt-1 text-sm text-mist-600">{unavailableText(months)}</p>
            )}
          </section>

          {detailsUrl && (
            <Link
              to={detailsUrl}
              className="flex items-center justify-between gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm font-bold text-brand-800 ring-1 ring-brand-100 hover:bg-brand-100"
            >
              <span>See full details, hours and ratings</span>
              <Icon name="arrow" className="size-4" />
            </Link>
          )}

          <p className="font-body flex items-start gap-2 text-xs text-mist-500">
            <Icon name="lock" className="mt-0.5 size-3.5 shrink-0 text-brand-500" />
            The exact address, spot number and gate code are shared once you book.
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t border-mist-100 p-4">
        {mine ? (
          <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-3 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
            <Icon name="home" className="size-4" /> This is your space
          </span>
        ) : spot.available && quote ? (
          <button type="button" onClick={onReserve} className="btn-primary flex-1 rounded-xl py-3 font-bold">
            Reserve for {inr(total)}
          </button>
        ) : spot.available ? (
          <span className="flex flex-1 items-center justify-center rounded-xl bg-mist-100 py-3 text-sm font-bold text-mist-500">{unavailableText(months)}</span>
        ) : (
          <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-mist-100 py-3 text-sm font-bold text-mist-500">
            <Icon name="lock" className="size-4" /> Booked for your time
          </span>
        )}
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-50 px-4 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100"
        >
          <Icon name="send" className="size-4" /> Directions
        </a>
      </div>
    </article>
  )
}

/** "Reserve for ₹900" on one line, with an info icon that shows how the price is worked out. */
function ReserveButton({ quote, onReserve }) {
  const [open, setOpen] = useState(false)
  const breakdown = `${inr(quote.rate)}${quote.per} × ${quote.qty} ${quote.unit}`
  return (
    <div className="btn-primary relative flex shrink-0 items-stretch rounded-xl">
      <button type="button" onClick={onReserve} className="rounded-l-xl py-2.5 pr-2 pl-3 text-sm font-bold whitespace-nowrap text-white">
        Reserve for <span className="font-extrabold">{inr(quote.total)}</span>
      </button>
      <button
        type="button"
        aria-label={`Price details: ${breakdown}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="grid place-items-center rounded-r-xl border-l border-white/25 px-2 hover:bg-white/10"
      >
        <Icon name="info" className="size-4 text-brand-50" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute right-0 bottom-full z-20 mb-2 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg"
        >
          {breakdown}
          <span className="absolute top-full right-3 size-2 -translate-y-1 rotate-45 bg-ink" />
        </span>
      )}
    </div>
  )
}

/** Shown instead of a price when the space doesn't offer the kind of booking searched for. */
const unavailableText = (months) => (months ? 'No monthly plan' : 'Monthly bookings only')

/** One "Verified" badge for the host and the place; hovering it shows which checks were passed. */
export function VerifiedBadges({ spot, className = '' }) {
  const checks = [spot.hostVerified && 'Host ID checked', spot.pincodeVerified && 'Address confirmed by India Post'].filter(Boolean)
  if (!checks.length) return null
  return (
    <span className={`flex ${className}`}>
      <span
        title={checks.join(' · ')}
        className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700 ring-1 ring-sky-200"
      >
        <Icon name="badge" className="size-3.5 text-sky-500" />
        Verified
      </span>
    </span>
  )
}

/** True when the space is open through at least one night (open until midnight and from midnight the next day). */
function openOvernight(windows = []) {
  return windows.some((w) => w.end === '24:00' && windows.some((n) => n.day === (w.day + 1) % 7 && n.start === '00:00'))
}

/** Feature tags with a solid icon each, so drivers can compare spaces at a glance. */
function spotFeatures(spot) {
  return [
    ['suv', 'van'].includes(spot.vehicleSize) && { icon: 'wide', label: 'Wide space' },
    spot.vehicleSize === 'hatchback' && { icon: 'narrow', label: 'Low space' },
    spot.vehicleSize === 'bike' && { icon: 'bike', label: 'Two-wheeler' },
    spot.covered && { icon: 'roof', label: 'Covered' },
    spot.wellLit && { icon: 'light', label: 'Well-lit' },
    spot.cctv && { icon: 'cctv', label: 'CCTV' },
    spot.multiEntry === true && { icon: 'twoWay', label: 'Multi-entry/exit' },
    spot.multiEntry === false && { icon: 'oneWay', label: 'Single-entry/exit' },
    openOvernight(spot.availability?.windows) && { icon: 'moon', label: 'Overnight available' },
    spot.evShare && { icon: 'bolt', label: 'EV charging' },
    spot.accessMethod === 'guard' && { icon: 'shield', label: 'Security guard' },
    spot.accessMethod === 'rfid' && { icon: 'ticket', label: 'Boom barrier' },
    spot.accessMethod === 'key' && { icon: 'lock', label: 'Lockable' },
  ].filter(Boolean)
}

export function FeatureTags({ spot, className = '' }) {
  const features = spotFeatures(spot)
  const listRef = useRef(null)
  // Which edges have more tags hidden past them, so a soft fade can hint that the row scrolls.
  const [edges, setEdges] = useState({ start: false, end: false })
  const measure = () => {
    const el = listRef.current
    if (!el) return
    const start = el.scrollLeft > 2
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }))
  }
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  if (!features.length) return null
  const mask =
    edges.start && edges.end
      ? 'mask-x-from-90% mask-x-to-100%'
      : edges.end
        ? 'mask-r-from-85% mask-r-to-100%'
        : edges.start
          ? 'mask-l-from-85% mask-l-to-100%'
          : ''
  return (
    <ul ref={listRef} onScroll={measure} aria-label="Features" className={`no-scrollbar flex w-full gap-1.5 overflow-x-auto ${mask} ${className}`}>
      {features.map((f) => (
        <li
          key={f.label}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-mist-50 px-2 py-1 text-xs font-semibold whitespace-nowrap text-mist-700 ring-1 ring-mist-100 ring-inset"
        >
          <Icon name={f.icon} className="size-3.5 text-brand-500" />
          {f.label}
        </li>
      ))}
    </ul>
  )
}

/** Hourly (or daily) and monthly prices, each in its own small box. */
export function PriceBoxes({ spot }) {
  const boxes = [
    spot.pricePerHour ? [spot.pricePerHour, 'hour'] : spot.pricePerDay ? [spot.pricePerDay, 'day'] : null,
    spot.pricePerMonth ? [spot.pricePerMonth, 'month'] : null,
  ].filter(Boolean)
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {boxes.map(([amount, unit]) => (
        <span key={unit} className="inline-flex items-baseline gap-0.5 rounded-lg bg-brand-50 px-2 py-1 whitespace-nowrap ring-1 ring-brand-100">
          <span className="text-sm font-extrabold text-brand-800">{inr(amount)}</span>
          <span className="font-body text-[11px] text-mist-500">/ {unit}</span>
        </span>
      ))}
    </div>
  )
}

/** Result card for the panel beside the map. */
export function SpotResultCard({ spot, hours, months, selected, onSelect, onHover, onReserve }) {
  const quote = bookingQuote(spot, { hours, months })
  const mine = isOwnSpot(spot, useAuth().user)
  return (
    <article
      onMouseEnter={() => onHover(spot.id)}
      onMouseLeave={() => onHover(null)}
      className={`rounded-2xl bg-white p-4 transition ${selected ? 'ring-2 ring-brand-400' : 'ring-1 ring-brand-100 hover:ring-brand-300'} ${
        spot.available ? '' : 'opacity-75'
      }`}
    >
      <div className="flex gap-3">
        {/* Picture on the left, with the save heart on its corner */}
        <div className="relative shrink-0">
          <button type="button" onClick={onSelect} tabIndex={-1} aria-hidden="true" className="block">
            <SpaceImage spot={spot} className={`block h-24 w-28 rounded-xl bg-brand-50 ${spot.available ? '' : 'grayscale'}`} />
          </button>
          <SaveButton spot={spot} className="absolute top-1.5 right-1.5" />
        </div>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onSelect} className="block w-full text-left">
            <span className="line-clamp-2 leading-snug font-bold text-ink">{placeName(spot)}</span>
            {spot.hostName && <span className="font-body block truncate text-xs text-mist-500">Managed by {spot.hostName}</span>}
            <VerifiedBadges spot={spot} className="mt-1" />
            <PriceBoxes spot={spot} />
          </button>
        </div>
      </div>
      <FeatureTags spot={spot} className="mt-3" />

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-mist-100 pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span
            className="flex items-center gap-1 font-semibold text-mist-700"
            title={`${formatDistance(spotTravel(spot).distance)} by road · ${spotTravel(spot).minutes} min ${travelMode(spot.type).verb}`}
          >
            <Icon name={travelMode(spot.type).icon} className="size-4 text-brand-500" />
            {spotTravel(spot).exact ? '' : '≈ '}
            {spotTravel(spot).minutes} min
          </span>
          <RatingPill rating={spot.rating} count={spot.reviewCount} />
        </div>
        {mine ? (
          <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-2.5 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
            <Icon name="home" className="size-4" /> Your space
          </span>
        ) : spot.available && quote ? (
          <ReserveButton quote={quote} onReserve={onReserve} />
        ) : spot.available ? (
          <span className="shrink-0 rounded-xl bg-mist-100 px-3 py-2.5 text-xs font-bold text-mist-500">{unavailableText(months)}</span>
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-mist-100 px-3 py-2.5 text-sm font-bold text-mist-500">
            <Icon name="lock" className="size-4" /> Booked
          </span>
        )}
      </div>
    </article>
  )
}
