// Rating tiers. Each tier has its own shade, from deep green (best) to red (lowest),
// used for the rating badges in the list, the map popup and the legend.
export const RATING_TIERS = [
  { min: 4.5, label: 'Excellent', badge: 'bg-emerald-600 text-white', soft: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-600' },
  { min: 4.0, label: 'Very good', badge: 'bg-green-500 text-white', soft: 'bg-green-50 text-green-800 ring-green-200', dot: 'bg-green-500' },
  { min: 3.5, label: 'Good', badge: 'bg-lime-500 text-white', soft: 'bg-lime-50 text-lime-800 ring-lime-200', dot: 'bg-lime-500' },
  { min: 3.0, label: 'Average', badge: 'bg-amber-400 text-amber-950', soft: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-400' },
  { min: 2.0, label: 'Below average', badge: 'bg-orange-500 text-white', soft: 'bg-orange-50 text-orange-800 ring-orange-200', dot: 'bg-orange-500' },
  { min: 0, label: 'Poor', badge: 'bg-red-500 text-white', soft: 'bg-red-50 text-red-800 ring-red-200', dot: 'bg-red-500' },
]
export const NEW_TIER = { label: 'New', badge: 'bg-brand-100 text-brand-800', soft: 'bg-brand-50 text-brand-800 ring-brand-200', dot: 'bg-brand-300' }

export const ratingTier = (rating) => (rating == null ? NEW_TIER : RATING_TIERS.find((t) => rating >= t.min))
