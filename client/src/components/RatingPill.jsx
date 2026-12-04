import { ratingTier } from '../lib/rating.js'
import Icon from './Icon.jsx'

/** A space's overall rating (the average of drivers' reviews), shaded by tier, with the review count. */
export default function RatingPill({ rating, count, className = '' }) {
  if (rating == null || !count) {
    return <span className={`font-body inline-flex items-center gap-1 text-xs text-mist-500 ${className}`}>No reviews yet</span>
  }
  const tier = ratingTier(rating)
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} title={`${tier.label}: ${rating.toFixed(1)} out of 5 from ${count} review${count === 1 ? '' : 's'}`}>
      <span className={`inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-xs font-extrabold ${tier.badge}`}>
        {rating.toFixed(1)} <Icon name="star" className="size-3" />
      </span>
      <span className="font-body text-xs text-mist-500">({count})</span>
    </span>
  )
}
