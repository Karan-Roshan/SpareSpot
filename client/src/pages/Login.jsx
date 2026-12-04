import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import { needsDetails, useAuth } from '../context/useAuth.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MOBILE = /^[6-9]\d{9}$/

const perks = [
  { icon: 'car', text: 'Book a guaranteed spot near work' },
  { icon: 'rupee', text: 'Earn from your empty parking' },
  { icon: 'ticket', text: 'OTP gate entry, verified users' },
]

/**
 * Log in and Sign up are separate pages that share this component (mode).
 *   Log in (/login):   email of an existing account → one-time code.
 *   Sign up (/signup): new email → one-time code → full name and mobile number.
 * The code is shown on screen in development.
 */
export default function Login({ mode = 'login' }) {
  const signup = mode === 'signup'
  const { user, sendOtp, verifyOtp, completeAccount } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const next = params.get('next')?.startsWith('/') ? params.get('next') : '/'

  // Switching between Log in and Sign up keeps the email already typed.
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [switchTo, setSwitchTo] = useState(false) // the email belongs on the other page
  const [otp, setOtp] = useState('')
  const [step, setStep] = useState(() => (needsDetails(user) ? 'details' : 'email')) // email | otp | details
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [mobile, setMobile] = useState(user?.mobile ?? '')

  // Count down to when a new code can be requested.
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  // Logged in with a complete account: carry on. Logged in but unfinished: the Sign up details step.
  if (user && !needsDetails(user)) return <Navigate to={next} replace />
  if (user && !signup) return <Navigate to={`/signup${location.search}`} replace />
  const current = user ? 'details' : step
  const other = signup ? '/login' : '/signup'

  const requestCode = async () => {
    setBusy(true)
    setError('')
    setSwitchTo(false)
    try {
      const res = await sendOtp(email.trim(), mode)
      setDevCode(res.devCode ?? '')
      setOtp('')
      setStep('otp')
      setResendIn(30)
    } catch (err) {
      setError(err.message)
      // Log in with an unknown email, or Sign up with a taken one: offer the other page.
      setSwitchTo(err.status === (signup ? 409 : 404))
      if (step !== 'email') setStep('email')
    } finally {
      setBusy(false)
    }
  }

  const onEmail = (e) => {
    e.preventDefault()
    if (!EMAIL.test(email.trim())) return setError('Enter a valid email address')
    requestCode()
  }

  const verify = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(otp)) return setError('Enter the 6-digit code')
    setBusy(true)
    setError('')
    try {
      const u = await verifyOtp(email.trim(), otp)
      if (needsDetails(u)) {
        setFullName(u.fullName ?? '')
        setMobile(u.mobile ?? '')
        setStep('details')
        setBusy(false)
      } else navigate(next, { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const saveDetails = async (e) => {
    e.preventDefault()
    if (fullName.trim().length < 2) return setError('Enter your full name')
    if (!MOBILE.test(mobile)) return setError('Enter a valid 10-digit Indian mobile number')
    setBusy(true)
    setError('')
    try {
      await completeAccount({ fullName: fullName.trim(), mobile })
      navigate(next, { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const back = () => {
    setStep('email')
    setOtp('')
    setError('')
  }

  const heading = (
    signup
      ? {
          email: ['Create your account', 'Enter your email to get started. We’ll send a code to verify it.'],
          otp: ['Verify your email', null],
          details: ['Almost done', 'Tell us your name and mobile number to finish setting up your account.'],
        }
      : {
          email: ['Welcome Back', 'Log in with the email you signed up with.'],
          otp: ['Check your email', null],
        }
  )[current]

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop) / header (phones) */}
      <aside className="relative overflow-hidden bg-gradient-to-br from-brand-500 via-brand-700 to-brand-950 px-6 pt-8 pb-24 text-white lg:flex lg:flex-col lg:p-12">
        <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-brand-300/30 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-20 size-72 rounded-full bg-accent-400/20 blur-3xl" />

        <div className="relative">
          <Logo light />
        </div>

        <div className="relative mt-10 lg:my-auto">
          <h2 className="max-w-md text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            Your parking earns <span className="text-accent-300">while you work.</span>
          </h2>
          <ul className="mt-8 hidden space-y-4 lg:block">
            {perks.map((p) => (
              <li key={p.text} className="flex items-center gap-3 text-brand-50">
                <span className="grid size-10 place-items-center rounded-xl bg-white/12 ring-1 ring-white/20">
                  <Icon name={p.icon} className="size-5" />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Form */}
      <main className="relative -mt-16 flex items-start justify-center px-4 pb-10 lg:mt-0 lg:items-center lg:px-10">
        <section className="card w-full max-w-md !bg-white p-6 shadow-2xl sm:p-8">
          {current === 'details' ? <Steps current={current} /> : <ModeSwitch signup={signup} search={location.search} email={email.trim()} />}
          {current !== 'details' && signup && (
            <div className="mt-5">
              <Steps current={current} />
            </div>
          )}
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">{heading[0]}</h1>
          <p className="font-body mt-2 text-mist-600">
            {current === 'otp' ? (
              <>
                Enter the code we sent to <span className="font-semibold break-all text-ink">{email.trim()}</span>{' '}
                <button type="button" onClick={back} className="font-semibold text-brand-600 hover:underline">
                  Change
                </button>
              </>
            ) : (
              heading[1]
            )}
          </p>

          {current === 'email' && (
            <form onSubmit={onEmail} className="mt-8 space-y-4" noValidate>
              <label className="block">
                <span className="text-sm font-semibold text-mist-700">
                  Email address <span className="text-red-600">*</span>
                </span>
                <div className="field mt-1.5">
                  <input
                    autoFocus
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent px-3 py-3 outline-none placeholder:text-mist-400"
                    placeholder="you@example.com"
                  />
                </div>
              </label>
              {error && (
                <p className="text-sm text-red-600">
                  {error}{' '}
                  {switchTo && (
                    <Link to={`${other}${location.search}`} state={{ email: email.trim() }} className="font-semibold text-brand-600 underline">
                      {signup ? 'Log in instead' : 'Sign up instead'}
                    </Link>
                  )}
                </p>
              )}
              <button disabled={busy} className="btn-primary w-full rounded-xl py-3 font-bold disabled:opacity-60">
                {busy ? 'Sending code…' : 'Send code'}
              </button>
              <p className="font-body text-center text-sm text-mist-600">
                {signup ? 'Already have an account?' : 'New to SpareSpot?'}{' '}
                <Link to={`${other}${location.search}`} state={{ email: email.trim() }} className="font-semibold text-brand-600 hover:underline">
                  {signup ? 'Log in' : 'Create an account'}
                </Link>
              </p>
            </form>
          )}

          {current === 'otp' && (
            <form onSubmit={verify} className="mt-8 space-y-4" noValidate>
              {/* Email isn't wired up yet, so development shows the code here; click it to fill it in. */}
              {devCode && (
                <button
                  type="button"
                  onClick={() => setOtp(devCode)}
                  title="Click to fill in the code"
                  className="flex w-full items-center justify-between rounded-xl bg-accent-100/80 px-4 py-3 text-left ring-1 ring-accent-300/50 transition hover:bg-accent-100"
                >
                  <span className="font-body text-sm font-semibold text-accent-800">Your email OTP:</span>
                  <span className="font-mono text-lg font-extrabold tracking-[0.3em] text-accent-900">{devCode}</span>
                </button>
              )}
              <label className="block">
                <span className="text-sm font-semibold text-mist-700">
                  One-time code <span className="text-red-600">*</span>
                </span>
                <div className="field mt-1.5">
                  <input
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-transparent px-3 py-3 text-center font-mono text-2xl tracking-[0.5em] text-brand-800 outline-none"
                  />
                </div>
              </label>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button disabled={busy} className="btn-primary w-full rounded-xl py-3 font-bold disabled:opacity-60">
                {busy ? 'Checking…' : signup ? 'Verify email' : 'Log in'}
              </button>
              <p className="font-body text-center text-sm text-mist-600">
                Didn’t get it?{' '}
                {resendIn > 0 ? (
                  <span>Resend in {resendIn}s</span>
                ) : (
                  <button type="button" onClick={requestCode} disabled={busy} className="font-semibold text-brand-600 hover:underline">
                    Resend code
                  </button>
                )}
              </p>
            </form>
          )}

          {current === 'details' && (
            <form onSubmit={saveDetails} className="mt-8 space-y-4" noValidate>
              {user?.email && (
                <p className="font-body flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200">
                  <Icon name="check" className="size-4 shrink-0" /> <span className="truncate">{user.email} verified</span>
                </p>
              )}
              <label className="block">
                <span className="text-sm font-semibold text-mist-700">
                  Full name <span className="text-red-600">*</span>
                </span>
                <div className="field mt-1.5">
                  <input
                    autoFocus
                    autoComplete="name"
                    maxLength={80}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-transparent px-3 py-3 outline-none placeholder:text-mist-400"
                    placeholder="Your full name"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-mist-700">
                  Mobile number <span className="text-red-600">*</span>
                </span>
                <div className="field mt-1.5 flex">
                  <span className="grid place-items-center border-r border-mist-200 px-3 font-medium text-brand-700">+91</span>
                  <input
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-transparent px-3 py-3 outline-none placeholder:text-mist-400"
                    placeholder="98765 43210"
                  />
                </div>
                <span className="font-body mt-1 block text-xs text-mist-500">Hosts and drivers use it to reach you about a booking.</span>
              </label>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button disabled={busy} className="btn-primary w-full rounded-xl py-3 font-bold disabled:opacity-60">
                {busy ? 'Saving…' : 'Finish & continue'}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  )
}

/** Email → Code → Your details */
function Steps({ current }) {
  const steps = [
    ['email', 'Email'],
    ['otp', 'Code'],
    ['details', 'Your details', 'Details'], // the short label is for very narrow phones
  ]
  const at = steps.findIndex(([k]) => k === current)
  return (
    <ol className="flex w-full items-center gap-1.5 text-xs font-bold min-[360px]:gap-2" aria-label="Steps">
      {steps.map(([key, label, short], i) => (
        <li key={key} className={`flex items-center gap-1.5 min-[360px]:gap-2 ${i < steps.length - 1 ? 'flex-1' : ''}`} aria-current={i === at ? 'step' : undefined}>
          <span
            className={`grid size-6 place-items-center rounded-full ${
              i < at ? 'bg-brand-600 text-white' : i === at ? 'bg-white text-brand-700 ring-2 ring-brand-500' : 'bg-mist-100 text-mist-400'
            }`}
          >
            {i < at ? <Icon name="check" className="size-3.5" /> : i + 1}
          </span>
          <span className={`whitespace-nowrap ${i === at ? 'text-ink' : 'text-mist-400'}`}>
            {short ? (
              <>
                <span className="min-[360px]:hidden">{short}</span>
                <span className="hidden min-[360px]:inline">{label}</span>
              </>
            ) : (
              label
            )}
          </span>
          {i < steps.length - 1 && <span className={`h-0.5 flex-1 rounded-full ${i < at ? 'bg-brand-500' : 'bg-mist-200'}`} />}
        </li>
      ))}
    </ol>
  )
}

/** Two tabs: Log in | Sign up. Each is its own page; the typed email carries over. */
function ModeSwitch({ signup, search, email }) {
  const tab = (active) =>
    `flex-1 rounded-lg py-2 text-center text-sm font-bold transition ${active ? 'bg-white text-brand-800 shadow-sm ring-1 ring-brand-100' : 'text-mist-500 hover:text-brand-700'}`
  return (
    <nav aria-label="Log in or sign up" className="flex gap-1 rounded-xl bg-mist-100 p-1">
      <Link to={`/login${search}`} state={{ email }} replace className={tab(!signup)} aria-current={!signup ? 'page' : undefined}>
        Log in
      </Link>
      <Link to={`/signup${search}`} state={{ email }} replace className={tab(signup)} aria-current={signup ? 'page' : undefined}>
        Sign up
      </Link>
    </nav>
  )
}
