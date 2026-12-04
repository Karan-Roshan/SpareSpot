// Shared by My spaces on the map and the Analytics pop-up.
export const placeName = (spot) => spot.area || spot.district || spot.title
export const findOption = (list, id) => list.find((o) => o.id === id)

/** A My spaces listing in the same shape as a search result, so the search page's card parts fit it. */
export const toMySpot = (l) => ({
  ...l,
  pricePerHour: l.prices?.hour,
  pricePerDay: l.prices?.day,
  pricePerMonth: l.prices?.month,
  covered: l.features?.covered,
  cctv: l.features?.cctv,
  wellLit: l.features?.wellLit,
  evCharger: l.features?.evCharger,
  live: l.status !== 'rejected',
})
