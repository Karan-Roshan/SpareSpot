import { readToken } from '../services/auth.js'

/** Requires `Authorization: Bearer <token>`; sets req.user = { id }. */
export function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Please log in' })
  try {
    req.user = { id: readToken(token) }
    next()
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' })
  }
}
