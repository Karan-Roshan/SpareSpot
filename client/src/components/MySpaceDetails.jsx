import { Link } from 'react-router-dom'
import { inr } from '../lib/earnings.js'
import { ACCESS_METHODS, BOOKING_TYPES, VEHICLE_SIZES } from '../lib/listingOptions.js'
import { ratingTier } from '../lib/rating.js'
import { SPACE_TYPES } from '../lib/spaceTypes.js'
import Icon from './Icon.jsx'
import SpaceImage from './SpaceImage.jsx'
import { findOption, placeName } from '../lib/mySpaces.js'
import SpotReviews from './find/Reviews.jsx'
import { FeatureTags, RatingBadge } from './find/SpotDetails.jsx'

const find = findOption

export function LivePill({ live, className = '' }) {
  return live ? (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 ${className}`}
    >
      <span className="size-1.5 rounded-full bg-emerald-500" /> Live
    </span>
  ) : (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 ring-1 ring-red-200 ${className}`}>
      Taken down
    </span>
  )
}

/** Full details of one of my spaces: beside the map on My spaces on the map, and in a pop-up on Analytics. */
export function MySpacePanel({ spot, onBack, backLabel = 'All spaces', backIcon = 'back', className = '' }) {
  const type = find(SPACE_TYPES, spot.spaceType)
  const size = find(VEHICLE_SIZES, spot.vehicleSize)
  const gate = find(ACCESS_METHODS, spot.accessMethod)
  const booking = find(BOOKING_TYPES, spot.bookingType)
  const tier = ratingTier(spot.rating)

  const about = [
    type && { icon: type.icon, title: type.label, text: type.hint },
    size && { icon: size.icon, title: `Fits up to: ${size.label}`, text: size.hint },
    spot.covered
      ? { icon: 'roof', title: 'Covered parking', text: 'Protected from sun and rain' }
      : { icon: 'sun', title: 'Open-air parking', text: 'Not covered' },
    spot.evCharger && { icon: 'bolt', title: 'EV charger', text: spot.evShare ? 'Shared with drivers' : 'Not shared with drivers' },
    booking && { icon: 'calendar', title: booking.label, text: booking.hint },
    gate && { icon: gate.icon, title: gate.label, text: gate.hint },
  ].filter(Boolean)

  return (
    <article className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-brand-100 ${className}`}>
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {/* Header */}
        <div className="relative h-40 bg-gradient-to-br from-brand-400 via-brand-600 to-brand-800">
          <SpaceImage spot={spot} className="h-full w-full" />
          <button
            type="button"
            onClick={onBack}
            className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-sm font-bold text-brand-800 shadow-sm hover:bg-white"
          >
            <Icon name={backIcon} className="size-4" /> {backLabel}
          </button>
          <LivePill live={spot.live} className="absolute top-3 right-3 shadow-sm" />
        </div>

        <div className="space-y-5 p-5">
          {/* Title */}
          <div>
            <h2 className="text-xl font-extrabold text-ink">{placeName(spot)}</h2>
            <p className="font-body mt-0.5 text-sm text-mist-600">{[spot.district, spot.state].filter((v) => v && v !== placeName(spot)).join(', ')}</p>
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
              ['Spaces', spot.count ?? 1],
              ['Fits', size?.tab ?? '—'],
              ['Pincode', spot.pincode || '—'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-mist-50 py-2.5 ring-1 ring-mist-100">
                <dt className="text-[11px] font-semibold text-mist-500">{label}</dt>
                <dd className="font-extrabold text-ink">{value}</dd>
              </div>
            ))}
          </dl>

          {/* Exact address: this is the host's own space */}
          <section>
            <h3 className="text-sm font-bold text-ink">Address</h3>
            <p className="font-body mt-2 flex gap-2 text-sm text-mist-700">
              <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-brand-500" />
              <span>
                {spot.address || '—'}
                {spot.landmark && <span className="block text-mist-500">Landmark: {spot.landmark}</span>}
              </span>
            </p>
          </section>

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
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 border-t border-mist-100 p-4">
        <Link to={`/spots/${spot.id}`} className="btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold">
          See how drivers see it <Icon name="arrow" className="size-4" />
        </Link>
        {spot.location && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${spot.location.lat},${spot.location.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-50 px-4 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100"
          >
            <Icon name="send" className="size-4" /> Directions
          </a>
        )}
      </div>
    </article>
  )
}
