import { AttributionControl } from 'maplibre-gl'

/**
 * Map credits as a small "i" button. MapLibre opens compact credits when the map first loads, which on a
 * phone covers the controls along the bottom of the map, so they start folded; tapping "i" still opens them.
 */
export function addFoldedAttribution(map, position) {
  map.addControl(new AttributionControl({ compact: true }), position)
  const fold = () => {
    const box = map.getContainer().querySelector('.maplibregl-ctrl-attrib')
    box?.classList.remove('maplibregl-compact-show')
    box?.removeAttribute('open')
  }
  fold()
  map.once('load', fold)
}
