/**
 * A space's title is "Type · Place" (e.g. "House Driveway · Rajouri Garden"). Cards show the place first, in bold,
 * with the type on the line below, so this splits it into the two parts.
 */
export function titleParts(title) {
  const [type, ...rest] = (title ?? '').split(' · ')
  const place = rest.join(' · ').trim()
  return place ? { place, type } : { place: type || 'Parking space', type: '' }
}
