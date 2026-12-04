import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api.js'
import { resetSaved } from '../lib/saved.js'
import { writeJson } from '../lib/storage.js'
import { AuthContext } from './useAuth.js'

/**
 * Login state backed by the API. The login token is kept in this browser; the
 * user's profile lives in MongoDB and is loaded with GET /api/users/me.
 *
 * status: 'loading' (checking a saved token) | 'ready' | 'error' (couldn't reach the API)
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() => (getToken() ? 'loading' : 'ready'))
  const [loadError, setLoadError] = useState('')
  // True right after a deliberate logout, so protected pages don't send people back where they were.
  const [loggedOut, setLoggedOut] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const logout = useCallback(() => {
    setToken(null)
    resetSaved()
    writeJson('sparespot.lastSearch', null) // the remembered home search (an address) stays private on shared devices
    setUser(null)
    setLoggedOut(true)
    setStatus('ready')
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null)
      resetSaved()
      setUser(null)
      setStatus('ready')
    })
  }, [])

  // Restore the session from a saved token.
  useEffect(() => {
    if (!getToken()) return
    const controller = new AbortController()
    api('/users/me', { signal: controller.signal })
      .then(({ user }) => {
        setUser(user)
        setStatus('ready')
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        if (err.status === 401) return // handler above already cleared the session
        setLoadError(err.message)
        setStatus('error')
      })
    return () => controller.abort()
  }, [attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }, [])

  /** Emails a login code. Returns { isNew, expiresIn, devCode? }: isNew means no account has this email yet. */
  // purpose: 'login' (the email must have an account) or 'signup' (it must not).
  const sendOtp = useCallback((email, purpose) => api('/auth/send-otp', { method: 'POST', body: { email, purpose } }), [])

  /** Checks the code; logs in (creating the account the first time). Returns the user. */
  const verifyOtp = useCallback(async (email, code) => {
    const { token, user } = await api('/auth/verify-otp', { method: 'POST', body: { email, code } })
    setToken(token)
    setUser(user)
    setLoggedOut(false)
    setStatus('ready')
    return user
  }, [])

  /** Last step of signing up: the full name and mobile number. */
  const completeAccount = useCallback(async (data) => {
    const { user } = await api('/users/me/complete', { method: 'POST', body: data })
    setUser(user)
    return user
  }, [])

  /** Uses an updated profile the server sent back (e.g. after a booking saved a new vehicle). */
  const applyUser = useCallback((next) => setUser(next), [])

  /** Saves the profile; throws an ApiError with a readable message on failure. */
  const updateProfile = useCallback(async (data) => {
    const { user } = await api('/users/me', { method: 'PATCH', body: data })
    setUser(user)
    return user
  }, [])

  const value = useMemo(
    () => ({ user, status, loadError, loggedOut, retry, sendOtp, verifyOtp, completeAccount, updateProfile, applyUser, logout }),
    [user, status, loadError, loggedOut, retry, sendOtp, verifyOtp, completeAccount, updateProfile, applyUser, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
