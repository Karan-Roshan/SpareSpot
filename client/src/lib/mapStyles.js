import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// MapLibre looks for its worker next to its own file, which moves when Vite bundles it.
setWorkerUrl(workerUrl)

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'
const esriLayer = (path, attribution) => ({
  type: 'raster',
  tiles: [`${ESRI}/${path}/MapServer/tile/{z}/{y}/{x}`],
  tileSize: 256,
  maxzoom: 19,
  ...(attribution && { attribution }),
})

/** The map looks shared by every MapLibre map in the app (Find parking, the listing pin). */
export const MAP_STYLES = {
  // Satellite photos (Esri World Imagery) with road and place names on top, so houses,
  // buildings and gates are clearly visible. No API key needed.
  satellite: {
    version: 8,
    sources: {
      imagery: esriLayer('World_Imagery', 'Imagery © Esri, Maxar, Earthstar Geographics'),
      roads: esriLayer('Reference/World_Transportation'),
      places: esriLayer('Reference/World_Boundaries_and_Places', 'Labels © Esri'),
    },
    layers: [
      { id: 'imagery', type: 'raster', source: 'imagery' },
      { id: 'roads', type: 'raster', source: 'roads', paint: { 'raster-opacity': 0.85 } },
      { id: 'places', type: 'raster', source: 'places' },
    ],
  },
  // OpenFreeMap: free street map from OpenStreetMap data. No API key, no usage limits.
  map: 'https://tiles.openfreemap.org/styles/liberty',
}

export const MAP_VIEWS = [
  { key: 'map', label: 'Map', icon: 'map' },
  { key: 'satellite', label: 'Satellite', icon: 'satellite' },
]

/** GeoJSON polygon approximating a circle of `metres` around a point. */
export function circle({ lat, lng }, metres, steps = 72) {
  const dLat = metres / 111320
  const dLng = metres / (111320 * Math.cos((lat * Math.PI) / 180))
  const ring = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * 2 * Math.PI
    return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]
  })
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} }
}
