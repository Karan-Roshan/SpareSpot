// Dummy photos for demo and sample spaces, served from client/public/demo-photos.
// CC0 photos from the WordPress.org photo directory (no attribution required).
const DEMO_PHOTOS = {
  driveway: ['driveway-1', 'driveway-2', 'driveway-3'],
  basement: ['basement-1', 'basement-2', 'basement-3'],
  garage: ['garage-1', 'garage-2'],
  society: ['society-1', 'society-2'],
  office: ['office-2', 'office-1'],
  plot: ['plot-1'],
  shop: ['shop-1'],
}

/** Two photos for a space of this type; `n` picks a different first photo for neighbouring spaces. */
export function demoPhotos(spaceType, n = 0) {
  const list = DEMO_PHOTOS[spaceType] ?? DEMO_PHOTOS.plot
  const first = list[n % list.length]
  return [first, ...list.filter((p) => p !== first)].slice(0, 2).map((p) => `/demo-photos/${p}.jpg`)
}
