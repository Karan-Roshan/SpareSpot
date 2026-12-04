import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { needsDetails, useAuth } from '../context/useAuth.js'
import Icon from './Icon.jsx'

export default function RequireAuth() {
  const { user, status, loadError, loggedOut, retry } = useAuth()
  const { pathname, search } = useLocation()

  if (status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center">
        <p className="font-body flex items-center gap-2 text-mist-500">
          <Icon name="spinner" className="size-5 animate-spin text-brand-500" /> Loading your account…
        </p>
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="card max-w-sm p-6 text-center">
          <p className="font-bold">Couldn’t load your account</p>
          <p className="font-body mt-1 text-sm text-mist-600">{loadError}</p>
          <button type="button" onClick={retry} className="btn-primary mt-5 rounded-xl px-5 py-2.5 font-bold">
            Try again
          </button>
        </div>
      </div>
    )
  }
  if (!user) {
    // After a deliberate logout, don't bounce the user back to the page they just left.
    const here = pathname + search
    // Someone opening the site fresh sees the welcome animation first; it leads on to sign in.
    if (here === '/' && !loggedOut) return <Navigate to="/welcome" replace />
    const next = !loggedOut && here !== '/' ? `?next=${encodeURIComponent(here)}` : ''
    return <Navigate to={`/login${next}`} replace />
  }
  // A new account finishes signing up (name and mobile) before using the app.
  if (needsDetails(user)) return <Navigate to={`/signup?next=${encodeURIComponent(pathname + search)}`} replace />
  return <Outlet />
}
