import mongoose from 'mongoose'
import { Review, Spot } from '../models/index.js'

/** Recomputes a space's overall rating from its reviews: the average (one decimal) and the count. */
export async function refreshSpotRating(spotId) {
  const [stats] = await Review.aggregate([
    { $match: { spotId: new mongoose.Types.ObjectId(String(spotId)) } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  const rating = stats ? Math.round(stats.avg * 10) / 10 : null
  const reviewCount = stats?.count ?? 0
  await Spot.updateOne({ _id: spotId }, { $set: { rating, reviewCount } })
  return { rating, reviewCount }
}

/** "Priya S." — first name and last initial only, so reviewers stay private. */
export function reviewerName(fullName) {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'A driver'
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.` : parts[0]
}

/** Reviews for one space (newest first) with a summary: average, count and how many of each star. */
export async function spotReviews(spotId, limit = 20) {
  const id = new mongoose.Types.ObjectId(String(spotId))
  const [list, counts] = await Promise.all([
    Review.find({ spotId: id }).sort({ createdAt: -1 }).limit(limit).populate('driverId', 'fullName').lean(),
    Review.aggregate([{ $match: { spotId: id } }, { $group: { _id: '$rating', n: { $sum: 1 } } }]),
  ])
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  for (const c of counts) distribution[c._id] = c.n
  const count = Object.values(distribution).reduce((a, b) => a + b, 0)
  const total = Object.entries(distribution).reduce((sum, [star, n]) => sum + Number(star) * n, 0)
  return {
    summary: { average: count ? Math.round((total / count) * 10) / 10 : null, count, distribution },
    reviews: list.map((r) => ({
      id: String(r._id),
      rating: r.rating,
      comment: r.comment ?? '',
      name: reviewerName(r.driverId?.fullName),
      createdAt: r.createdAt,
    })),
  }
}
