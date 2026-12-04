// Finds map coordinates for a PIN code with OpenStreetMap's Nominatim service.
// Returns { lat, lng } or null. Nominatim allows light use (max ~1 request/second).
export async function geocodePincode(pincode, area) {
  const tries = [
    `postalcode=${pincode}&country=India`,
    area ? `q=${encodeURIComponent(`${area}, ${pincode}, India`)}` : null,
  ].filter(Boolean)
  for (const query of tries) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${query}&format=json&limit=1`, {
        signal: AbortSignal.timeout(8000),
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) continue
      const [hit] = await res.json()
      if (hit) return { lat: Number(hit.lat), lng: Number(hit.lon) }
    } catch {
      /* try the next query */
    }
  }
  return null
}

export const INDIA_CENTER = { lat: 22.5, lng: 79 }
