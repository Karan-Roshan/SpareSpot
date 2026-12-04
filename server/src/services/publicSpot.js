// The public view of a listed space, shared by search, the spot page and saved spaces.
// Drivers only get the exact address, entry notes and precise pin after they book
// (GET /api/bookings/me). Search and spot pages show public details only.
export const PUBLIC_FIELDS =
  'title area district state pincode pincodeVerified spaceType count vehicleSize type covered evShare wellLit cctv bookingType availability multiEntry pricePerHour pricePerDay pricePerMonth cancellation accessMethod description nearby location photos rating reviewCount hostId'
const round3 = (n) => Math.round(n * 1000) / 1000 // ≈100 m

export function toPublicSpot(spot, { allPhotos = false } = {}) {
  const [lng, lat] = spot.location.coordinates
  const { location: _location, photos, hostId, ...rest } = spot
  return {
    ...rest,
    // Only the host's first name is public ("Managed by Priya").
    hostName: hostId?.fullName?.trim().split(/\s+/)[0] || null,
    // "Verified host": the host's ID has been checked (KYC).
    hostVerified: hostId?.kycStatus === 'verified',
    // Lets the website mark the signed-in host's own spaces (hosts can't book their own space).
    hostUserId: hostId?._id ? String(hostId._id) : hostId ? String(hostId) : null,
    id: String(spot._id),
    approxLocation: { lat: round3(lat), lng: round3(lng) },
    photos: allPhotos ? photos : undefined,
    cover: photos?.[0] ?? null,
  }
}
