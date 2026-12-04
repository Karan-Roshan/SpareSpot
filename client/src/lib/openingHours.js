// Mirrors the server's opening-hours rule (server/src/services/bookingRules.js checkAvailability),
// used for the dev-only sample spaces, which never reach the server.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** True when the space is open for the whole of [start, end), across midnight too. */
export function isOpenFor(availability, start, end) {
  const windows = availability?.windows ?? []
  let cursor = new Date(start).getTime()
  const stop = new Date(end).getTime()
  if (!windows.length || !(stop > cursor)) return false
  while (cursor < stop) {
    const ist = new Date(cursor + IST_OFFSET_MS)
    const day = ist.getUTCDay()
    const from = ist.getUTCHours() * 60 + ist.getUTCMinutes()
    const midnight = (Math.floor((cursor + IST_OFFSET_MS) / DAY_MS) + 1) * DAY_MS - IST_OFFSET_MS
    const pieceEnd = Math.min(stop, midnight)
    const to = from + (pieceEnd - cursor) / 60000
    if (!windows.some((w) => w.day === day && from >= toMinutes(w.start) && to <= toMinutes(w.end))) return false
    if (pieceEnd - new Date(start).getTime() > 31 * DAY_MS) break
    cursor = pieceEnd
  }
  return true
}
