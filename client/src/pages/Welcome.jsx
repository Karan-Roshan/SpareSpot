import { useEffect } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import ParkingScene, { PARKED_AT } from '../components/welcome/ParkingScene.jsx'
import { useAuth } from '../context/useAuth.js'

/**
 * Go on to Log in with a smooth hand-over: the scene zooms and fades while the page fades in
 * (styles in index.css). Browsers without view transitions just switch pages.
 */
function goToLogin(navigate) {
  const go = () => navigate('/login', { replace: true })
  if (document.startViewTransition) document.startViewTransition(() => flushSync(go))
  else go()
}

/** First screen for signed-out visitors: a short parking animation, then "Book your spot" leads to sign in. */
export default function Welcome() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const onLeave = (e) => {
    e.preventDefault()
    goToLogin(navigate)
  }
  // If the visitor doesn't tap anything, carry on to Log in 5 seconds after the car has parked.
  useEffect(() => {
    if (user) return
    const t = setTimeout(() => goToLogin(navigate), (PARKED_AT + 5) * 1000)
    return () => clearTimeout(t)
  }, [user, navigate])
  if (user) return <Navigate to="/" replace />

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-brand-900 text-white">
      {/* The 3D scene fills the whole page, behind everything */}
      <div className="intro-fade absolute inset-0" style={{ '--d': '0s' }}>
        <ParkingScene />
      </div>
      {/* Darker at the top and bottom so the heading and button stay easy to read */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-brand-950 via-brand-950/75 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-brand-950 via-brand-950/60 to-transparent" />

      <header className="relative flex items-center justify-between px-5 py-4 sm:px-8">
        <Logo light />
        <Link to="/login" replace onClick={onLeave} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-100 hover:bg-white/10">
          Skip
        </Link>
      </header>

      <div className="pointer-events-none relative flex flex-1 flex-col justify-between px-5 pt-4 pb-12 text-center sm:pb-16">
        <h1 className="intro-fade mx-auto max-w-5xl text-3xl font-extrabold tracking-tight drop-shadow-lg sm:text-5xl" style={{ '--d': '0.1s' }}>
          Your parking spot, <span className="text-brand-300">already waiting</span>
        </h1>
        <Link
          to="/login"
          replace
          onClick={onLeave}
          className="intro-fade btn-primary pointer-events-auto mx-auto inline-flex items-center gap-2 rounded-2xl px-8 py-3.5 text-lg font-bold shadow-xl"
          style={{ '--d': `${PARKED_AT + 0.3}s` }}
        >
          <Icon name="parking" className="size-5" />
          Book your spot
          <Icon name="arrow" className="size-5" />
        </Link>
      </div>
    </main>
  )
}
