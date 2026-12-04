import { useEffect, useState } from 'react'
import { ratingTier } from '../../lib/rating.js'
import { fetchSpotReviews } from '../../lib/reviewsApi.js'
import Icon from '../Icon.jsx'

const dateFmt = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' })

export function Stars({ rating, className = 'size-4' }) {
  return (
    <span className="inline-flex text-amber-400" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" className={`${className} ${i <= Math.round(rating) ? '' : 'text-mist-200'}`} />
      ))}
    </span>
  )
}

/**
 * Ratings and reviews for one space. The overall rating is the average of every driver's rating.
 * `limit` caps how many reviews are listed; `compact` is the smaller version for the panel beside the map.
 */
export default function SpotReviews({ spot, limit = 20, compact = false }) {
  const [state, setState] = useState({ id: null, data: null, failed: false })
  useEffect(() => {
    const ctrl = new AbortController()
    fetchSpotReviews(spot, { limit }, ctrl.signal)
      .then((data) => setState({ id: spot.id, data, failed: false }))
      .catch(() => !ctrl.signal.aborted && setState({ id: spot.id, data: null, failed: true }))
    return () => ctrl.abort()
  }, [spot, limit])

  const loading = state.id !== spot.id
  const summary = state.data?.summary
  const reviews = state.data?.reviews ?? []
  const average = summary?.average ?? spot.rating
  const count = summary?.count ?? spot.reviewCount ?? 0

  if (average == null || !count) {
    return (
      <p className="font-body text-sm text-mist-600">No reviews yet. Drivers can rate this space after their booking, so be one of the first to review it.</p>
    )
  }

  const tier = ratingTier(average)
  const dist = summary?.distribution
  return (
    <div className={compact ? 'space-y-3' : 'space-y-5'}>
      <div className={`grid gap-4 ${compact || !dist ? '' : 'sm:grid-cols-[11rem_1fr] sm:items-center'}`}>
        <div className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ${tier.soft} ${compact || !dist ? '' : 'sm:flex-col sm:p-4 sm:text-center'}`}>
          <p className={`font-extrabold ${compact ? 'text-2xl' : 'text-4xl'}`}>{average.toFixed(1)}</p>
          <div>
            <Stars rating={average} />
            <p className="font-body text-xs">
              {tier.label} · {count} review{count === 1 ? '' : 's'}
            </p>
          </div>
        </div>
        {dist && !compact && (
          <ul className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const n = dist[star] ?? 0
              return (
                <li key={star} className="flex items-center gap-2 text-sm">
                  <span className="flex w-8 items-center gap-0.5 font-semibold text-ink">
                    {star} <Icon name="star" className="size-3.5 text-amber-400" />
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-mist-100">
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(n / count) * 100}%` }} />
                  </span>
                  <span className="font-body w-6 text-right text-xs text-mist-500">{n}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {loading ? (
        <p className="font-body flex items-center gap-2 text-sm text-mist-500">
          <Icon name="spinner" className="size-4 animate-spin text-brand-500" /> Loading reviews…
        </p>
      ) : state.failed ? (
        <p className="font-body text-sm text-mist-500">Reviews couldn’t be loaded right now.</p>
      ) : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-2xl bg-mist-50 p-3 ring-1 ring-mist-100">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{r.name[0]}</span>
                  <span className="text-sm font-bold text-ink">{r.name}</span>
                </span>
                <span className="font-body text-xs text-mist-500">{dateFmt.format(new Date(r.createdAt))}</span>
              </div>
              <div className="mt-1.5">
                <Stars rating={r.rating} className="size-3.5" />
              </div>
              {r.comment && <p className="font-body mt-1 text-sm text-mist-700">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
