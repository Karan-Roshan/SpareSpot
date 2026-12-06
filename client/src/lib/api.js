import { readJson, writeJson } from './storage.js'

// Talks to the SpareSpot API. In development Vite proxies /api to http://localhost:5000.
const TOKEN_KEY = 'sparespot.token'

export const getToken = () => readJson(TOKEN_KEY)
export const setToken = (token) => writeJson(TOKEN_KEY, token)

let onUnauthorized = () => {}
/** The auth provider registers this so an expired session logs the user out everywhere. */
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn
}

export class ApiError extends Error {
  constructor(message, status, field) {
    super(message)
    this.status = status
    this.field = field
  }
}

export async function api(path, { method = 'GET', body, signal, keepalive = false } = {}) {
  const token = getToken()
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      keepalive,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('Can’t reach SpareSpot right now. Check your connection and try again.', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized()
    // 502–504 with no message from SpareSpot: the server is restarting or unreachable (the request never reached it).
    // A 503 that SpareSpot sent itself (e.g. "The database is not connected") keeps its own message.
    if (res.status >= 502 && res.status <= 504 && !data.error) throw new ApiError('SpareSpot is briefly unavailable. Nothing was charged. Please try again in a moment.', res.status)
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.field)
  }
  return data
}
