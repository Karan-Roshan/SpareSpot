// Indian PIN codes: 6 digits, first digit 1–9.
export const PIN_FORMAT = /^[1-9]\d{5}$/

/**
 * Looks a PIN code up with India Post's free public API.
 * Resolves to one of:
 *   { status: 'valid', area, district, state }
 *   { status: 'invalid' }                       — India Post has no such PIN
 *   { status: 'unverified' }                    — the lookup itself failed (offline, timeout)
 */
export async function lookupPincode(pin, signal) {
  const timeout = AbortSignal.timeout(8000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: combined })
    if (!res.ok) return { status: 'unverified' }
    const [data] = await res.json()
    const offices = data?.PostOffice
    if (data?.Status !== 'Success' || !offices?.length) return { status: 'invalid' }
    // Prefer a delivery office: its name is usually the locality people know.
    const office = offices.find((o) => o.DeliveryStatus === 'Delivery') ?? offices[0]
    return { status: 'valid', area: office.Name, district: office.District, state: office.State }
  } catch (err) {
    if (signal?.aborted) throw err // superseded by a newer lookup
    return { status: 'unverified' }
  }
}
