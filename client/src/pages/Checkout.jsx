import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import RatingPill from '../components/RatingPill.jsx'
import SpaceImage from '../components/SpaceImage.jsx'
import { useAuth } from '../context/useAuth.js'
import { api } from '../lib/api.js'
import { inr } from '../lib/earnings.js'
import { cancellationText } from '../lib/listingOptions.js'
import { isOwnSpot, OWN_SPACE_TEXT } from '../lib/ownership.js'
import { bookingQuote, fetchSpot } from '../lib/spotsApi.js'

// Same rules as the server (routes/bookings.js).
const MOBILE = /^[6-9]\d{9}$/
const VEHICLE_NO = /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/
const DRIVER_FEE = 10
const MONTH_MS = 30 * 24 * 3_600_000

const whenFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
const when = (d) => whenFmt.format(new Date(d)).replace(/\b(am|pm)\b/, (m) => m.toUpperCase())
const plateFormat = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11)

/** Turns the link's ?from=&until= (or ?from=&months=) into the booking window. */
function readTimes(params) {
  const months = params.get('type') === 'monthly' || params.get('months') ? Math.min(12, Math.max(1, Number(params.get('months')) || 1)) : null
  let from = params.get('from')
  if (!from) {
    const d = new Date(Date.now() + (months ? 24 : 1) * 3_600_000)
    d.setMinutes(0, 0, 0)
    if (months) d.setHours(9)
    from = d.toISOString()
  }
  const until = months ? new Date(new Date(from).getTime() + months * MONTH_MS).toISOString() : params.get('until')
  return { from, until, months }
}

/**
 * Checkout: confirm the booking and pay, one step at a time —
 * 1. phone number, 2. name and vehicle, 3. payment (test mode). Then the booking is confirmed with a gate code.
 */
export default function Checkout() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user, applyUser } = useAuth()
  const [{ from, until, months }] = useState(() => readTimes(params))
  const hours = from && until ? (new Date(until) - new Date(from)) / 3_600_000 : 0

  const [spotState, setSpotState] = useState({ status: 'loading', spot: null })
  useEffect(() => {
    if (id.startsWith('sample-')) return
    const ctrl = new AbortController()
    fetchSpot(id, { from, to: until }, ctrl.signal)
      .then((spot) => setSpotState({ status: 'ready', spot }))
      .catch((err) => !ctrl.signal.aborted && setSpotState({ status: 'error', spot: null, message: err.message }))
    return () => ctrl.abort()
  }, [id, from, until])

  const [step, setStep] = useState(1)
  const [phone, setPhone] = useState(user?.mobile ?? '')
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [vehicleNo, setVehicleNo] = useState(user?.vehicles?.[0]?.number ?? '')
  const [errors, setErrors] = useState({})
  const [paying, setPaying] = useState(false)
  const [confirmed, setConfirmed] = useState(null)
  // Checked once when the page opens (the server checks again when paying).
  const [startPassed] = useState(() => !!from && new Date(from) < new Date(Date.now() - 5 * 60_000))

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/search'))

  if (id.startsWith('sample-')) {
    return (
      <Notice icon="info" title="This is a sample space" onBack={goBack}>
        Sample spaces are shown while no real hosts are listed nearby, so they can’t be booked. Search an area with live spaces, such as Saket or Lajpat Nagar.
      </Notice>
    )
  }
  if (spotState.status === 'loading') {
    return (
      <p className="font-body flex items-center gap-2 p-6 text-sm text-mist-500">
        <Icon name="spinner" className="size-4 animate-spin text-brand-500" /> Loading your booking…
      </p>
    )
  }
  if (spotState.status === 'error') {
    return (
      <Notice icon="alert" title="This space can’t be booked right now" onBack={goBack}>
        {spotState.message}
      </Notice>
    )
  }

  const spot = spotState.spot
  if (confirmed) return <Confirmed booking={confirmed} spot={spot} />

  const quote = bookingQuote(spot, { hours, months })
  const total = quote ? quote.total + DRIVER_FEE : null
  const place = [spot.area, spot.district].filter(Boolean).join(', ')
  const blocked = isOwnSpot(spot, user) ? `${OWN_SPACE_TEXT} Try a space listed by another host.` : startPassed ? 'The start time you chose has passed.' : spot.available === false ? 'This space is already booked for your time.' : !quote ? (months ? 'This space doesn’t take monthly bookings.' : 'This space only takes monthly bookings.') : null

  const savePhone = (e) => {
    e.preventDefault()
    if (!MOBILE.test(phone)) {
      return setErrors({ phone: phone.length !== 10 ? 'Enter your 10-digit mobile number' : 'Indian mobile numbers start with 6, 7, 8 or 9' })
    }
    setErrors({})
    setStep(2)
  }
  const saveDetails = (e) => {
    e.preventDefault()
    const next = {}
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name'
    if (!VEHICLE_NO.test(vehicleNo)) next.vehicleNo = 'Enter a valid vehicle number, e.g. DL3CAB1234'
    setErrors(next)
    if (!Object.keys(next).length) setStep(3)
  }
  const pay = async (payment) => {
    setPaying(true)
    setErrors({})
    try {
      const { booking, user: updated } = await api('/bookings', {
        method: 'POST',
        body: { spotId: spot.id, start: from, end: until, months: months ?? undefined, phone, fullName: fullName.trim(), vehicleNo, vehicleType: spot.type, payment },
      })
      if (updated) applyUser(updated)
      setConfirmed(booking)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      const field = err.field === 'phone' ? 1 : err.field === 'fullName' || err.field === 'vehicleNo' ? 2 : 3
      setStep(field)
      setErrors({ [err.field ?? 'payment']: err.message })
    } finally {
      setPaying(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <button type="button" onClick={goBack} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:text-brand-900">
        <Icon name="back" className="size-4" /> Back
      </button>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        {user?.fullName ? `${user.fullName.split(' ')[0]}, confirm` : 'Confirm'} your booking and pay
      </h1>

      {blocked && (
        <div role="alert" className="font-body mt-4 flex items-start gap-2 rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          <span>
            {blocked}{' '}
            <button type="button" onClick={goBack} className="font-bold underline">
              {isOwnSpot(spot, user) ? 'Back to spaces' : 'Pick a new time'}
            </button>
          </span>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-4">
          {/* Booking details */}
          <section className="card p-5">
            <h2 className="text-lg font-extrabold text-ink">Booking details</h2>
            <dl className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                ['Arriving', when(from), 'calendar'],
                ['Leaving', when(until), 'calendar'],
                ['Duration', months ? `${months} month${months > 1 ? 's' : ''}` : `${Math.ceil(hours)} hour${Math.ceil(hours) === 1 ? '' : 's'}`, 'clock'],
              ].map(([label, value, icon]) => (
                <div key={label} className="rounded-xl bg-mist-50 p-3 ring-1 ring-mist-100">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-mist-500">
                    <Icon name={icon} className="size-3.5 text-brand-500" /> {label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 1. Phone */}
          <Step n={1} title="Your phone number" done={step > 1} active={step === 1} summary={`+91 ${phone}`} onEdit={() => setStep(1)}>
            <form onSubmit={savePhone} noValidate>
              <p className="font-body text-sm text-mist-600">In case the host needs to reach you about your booking.</p>
              <label className="mt-3 block text-sm font-semibold text-ink" htmlFor="co-phone">
                Mobile number
              </label>
              <div className={`field mt-1.5 flex max-w-sm overflow-hidden ${errors.phone ? 'shadow-[inset_0_0_0_2px_var(--color-red-400)]!' : ''}`}>
                <span className="grid place-items-center border-r border-mist-200 bg-mist-50 px-3.5 font-bold text-brand-700">+91</span>
                <input
                  id="co-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  aria-invalid={!!errors.phone}
                  className="w-full bg-transparent px-3.5 py-2.5 font-semibold tracking-wide outline-none"
                />
                {MOBILE.test(phone) && <Icon name="checkCircle" className="mr-3 size-5 self-center text-emerald-500" />}
              </div>
              <FieldError text={errors.phone} />
              <button type="submit" className="btn-primary mt-4 rounded-xl px-5 py-2.5 text-sm font-bold">
                Save and continue
              </button>
            </form>
          </Step>

          {/* 2. Name and vehicle */}
          <Step n={2} title="Your details and vehicle" done={step > 2} active={step === 2} summary={`${fullName} · ${vehicleNo}`} onEdit={() => setStep(2)}>
            <form onSubmit={saveDetails} noValidate className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-ink" htmlFor="co-name">
                  Full name
                </label>
                <input
                  id="co-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  placeholder="e.g. Priya Sharma"
                  aria-invalid={!!errors.fullName}
                  className={`field mt-1.5 w-full max-w-sm px-3.5 py-2.5 font-semibold ${errors.fullName ? 'shadow-[inset_0_0_0_2px_var(--color-red-400)]!' : ''}`}
                />
                <FieldError text={errors.fullName} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-ink" htmlFor="co-plate">
                  Vehicle number
                </label>
                <p className="font-body text-xs text-mist-500">Shared with the host so they know which vehicle to expect.</p>
                {user?.vehicles?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {user.vehicles.map((v) => (
                      <button
                        key={v.number}
                        type="button"
                        onClick={() => setVehicleNo(v.number)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-bold ring-1 transition ${
                          vehicleNo === v.number ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-ink ring-mist-200 hover:ring-brand-300'
                        }`}
                      >
                        <Icon name={v.type === 'bike' ? 'bike' : 'car'} className="size-4" /> {v.number}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  id="co-plate"
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(plateFormat(e.target.value))}
                  autoComplete="off"
                  placeholder="e.g. DL3CAB1234"
                  aria-invalid={!!errors.vehicleNo}
                  className={`field mt-2 w-full max-w-sm px-3.5 py-2.5 font-mono font-bold tracking-widest uppercase ${
                    errors.vehicleNo ? 'shadow-[inset_0_0_0_2px_var(--color-red-400)]!' : ''
                  }`}
                />
                <FieldError text={errors.vehicleNo} />
              </div>
              <button type="submit" className="btn-primary rounded-xl px-5 py-2.5 text-sm font-bold">
                Save and continue
              </button>
            </form>
          </Step>

          {/* 3. Payment */}
          <Step n={3} title="Payment" active={step === 3}>
            <PaymentForm total={total} disabled={!!blocked} paying={paying} error={errors.payment} onPay={pay} />
          </Step>
        </div>

        {/* The space and the price */}
        <aside className="card overflow-hidden lg:sticky lg:top-20">
          <SpaceImage spot={spot} className="block h-40 w-full bg-brand-50 object-cover" />
          <div className="space-y-4 p-5">
            <div>
              <p className="text-lg font-extrabold text-ink">{place}</p>
              <p className="font-body text-sm text-mist-500">{spot.title?.split(' · ')[0]}</p>
              <RatingPill rating={spot.rating} count={spot.reviewCount} className="mt-1.5" />
            </div>
            {quote && (
              <dl className="font-body space-y-2 border-t border-mist-100 pt-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-mist-600">
                    {inr(quote.rate)}
                    {quote.per} × {quote.qty} {quote.unit}
                  </dt>
                  <dd className="font-semibold text-ink">{inr(quote.total)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-mist-600">Booking fee</dt>
                  <dd className="font-semibold text-ink">{inr(DRIVER_FEE)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-mist-100 pt-2 text-base">
                  <dt className="font-bold text-ink">Total</dt>
                  <dd className="font-extrabold text-brand-800">{inr(total)}</dd>
                </div>
              </dl>
            )}
            {spot.cancellation && (
              <p className="font-body flex items-start gap-2 text-xs text-mist-600">
                <Icon name="info" className="mt-0.5 size-3.5 shrink-0 text-brand-500" />
                {cancellationText(spot.cancellation, from)}
              </p>
            )}
            <p className="font-body flex items-start gap-2 text-xs text-mist-500">
              <Icon name="lock" className="mt-0.5 size-3.5 shrink-0 text-brand-500" />
              The exact address and your gate code are shown as soon as you pay.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

/** One step of the checkout: open while active, a one-line summary with Edit once done. */
function Step({ n, title, active, done, summary, onEdit, children }) {
  return (
    <section className={`card p-5 transition ${active ? 'ring-2 ring-brand-300' : ''}`}>
      <div className="flex items-center gap-3">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${
            done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-600 text-white' : 'bg-mist-100 text-mist-500'
          }`}
        >
          {done ? <Icon name="check" className="size-4" /> : n}
        </span>
        <h2 className={`flex-1 text-lg font-extrabold ${active || done ? 'text-ink' : 'text-mist-400'}`}>{title}</h2>
        {done && (
          <button type="button" onClick={onEdit} className="text-sm font-bold text-brand-700 hover:text-brand-900">
            Edit
          </button>
        )}
      </div>
      {done && summary && <p className="font-body mt-1 pl-11 text-sm text-mist-600">{summary}</p>}
      {active && <div className="mt-4 pl-0 sm:pl-11">{children}</div>}
    </section>
  )
}

const TEST_CARD = { number: '4111 1111 1111 1111', expiry: '12/30', cvv: '123', name: 'Test Driver' }

/** Card or UPI. Test mode only: no money is taken, and full card details never leave this form except the last 4 digits being stored. */
function PaymentForm({ total, disabled, paying, error, onPay }) {
  const [method, setMethod] = useState('card')
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '', name: '' })
  const [upiId, setUpiId] = useState('')
  const [local, setLocal] = useState('')

  const setNumber = (v) => setCard((c) => ({ ...c, number: v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ') }))
  const setExpiry = (v) => {
    const d = v.replace(/\D/g, '').slice(0, 4)
    setCard((c) => ({ ...c, expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }))
  }

  const submit = (e) => {
    e.preventDefault()
    if (method === 'card') {
      const [mm, yy] = card.expiry.split('/').map(Number)
      if (card.number.replace(/\s/g, '').length !== 16) return setLocal('Enter the 16-digit card number')
      if (!(mm >= 1 && mm <= 12) || !(new Date(2000 + yy, mm) > new Date())) return setLocal('Enter a valid expiry date (MM/YY)')
      if (!/^\d{3}$/.test(card.cvv)) return setLocal('Enter the 3-digit CVV')
      if (card.name.trim().length < 2) return setLocal('Enter the name on the card')
      setLocal('')
      onPay({ method: 'card', number: card.number, expiry: card.expiry, cvv: card.cvv })
    } else {
      if (!/^[\w.-]{2,}@[a-z]{2,}$/i.test(upiId)) return setLocal('Enter a valid UPI ID, e.g. name@okaxis')
      setLocal('')
      onPay({ method: 'upi', upiId })
    }
  }

  const input = 'field w-full px-3.5 py-2.5 font-semibold'
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="font-body flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
        <Icon name="info" className="mt-0.5 size-4 shrink-0" />
        <span>
          Test mode: no real money is taken.{' '}
          <button
            type="button"
            onClick={() => (method === 'card' ? setCard(TEST_CARD) : setUpiId('testdriver@okaxis'))}
            className="font-bold underline"
          >
            Fill in test {method === 'card' ? 'card' : 'UPI'} details
          </button>
        </span>
      </p>

      <div role="tablist" aria-label="Payment method" className="grid max-w-sm grid-cols-2 gap-1 rounded-2xl bg-mist-100 p-1">
        {[
          ['card', 'Card', 'wallet'],
          ['upi', 'UPI', 'phone'],
        ].map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={method === id}
            onClick={() => {
              setMethod(id)
              setLocal('')
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold transition ${method === id ? 'bg-white text-brand-800 shadow-sm' : 'text-mist-600'}`}
          >
            <Icon name={icon} className="size-4" /> {label}
          </button>
        ))}
      </div>

      {method === 'card' ? (
        <div className="grid max-w-md grid-cols-2 gap-3">
          <label className="col-span-2 block text-sm font-semibold text-ink">
            Card number
            <input value={card.number} onChange={(e) => setNumber(e.target.value)} inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" className={`${input} mt-1.5 font-mono tracking-wider`} />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Expiry
            <input value={card.expiry} onChange={(e) => setExpiry(e.target.value)} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" className={`${input} mt-1.5 font-mono`} />
          </label>
          <label className="block text-sm font-semibold text-ink">
            CVV
            <input
              value={card.cvv}
              onChange={(e) => setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) }))}
              type="password"
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="123"
              className={`${input} mt-1.5 font-mono`}
            />
          </label>
          <label className="col-span-2 block text-sm font-semibold text-ink">
            Name on card
            <input value={card.name} onChange={(e) => setCard((c) => ({ ...c, name: e.target.value }))} autoComplete="cc-name" placeholder="As printed on the card" className={`${input} mt-1.5`} />
          </label>
        </div>
      ) : (
        <label className="block max-w-sm text-sm font-semibold text-ink">
          UPI ID
          <input value={upiId} onChange={(e) => setUpiId(e.target.value.trim())} autoComplete="off" placeholder="name@okaxis" className={`${input} mt-1.5`} />
        </label>
      )}

      <FieldError text={local || error} />
      <button type="submit" disabled={disabled || paying || total == null} className="btn-primary inline-flex w-full max-w-md items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold disabled:cursor-not-allowed disabled:opacity-50">
        {paying ? (
          <>
            <Icon name="spinner" className="size-5 animate-spin" /> Paying…
          </>
        ) : (
          <>
            <Icon name="lock" className="size-4" /> Pay {total != null ? inr(total) : ''}
          </>
        )}
      </button>
      <p className="font-body flex items-center gap-1.5 text-xs text-mist-500">
        <Icon name="shield" className="size-3.5 text-brand-500" /> Payments are secure and encrypted. Only the last 4 digits of a card are kept.
      </p>
    </form>
  )
}

function FieldError({ text }) {
  if (!text) return null
  return (
    <p role="alert" className="font-body mt-1.5 flex items-center gap-1.5 text-sm text-red-600">
      <Icon name="alert" className="size-4 shrink-0" /> {text}
    </p>
  )
}

function Notice({ icon, title, children, onBack }) {
  return (
    <div className="mx-auto max-w-xl">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:text-brand-900">
        <Icon name="back" className="size-4" /> Back
      </button>
      <div className="card mt-4 p-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon name={icon} className="size-6" />
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-ink">{title}</h1>
        <p className="font-body mt-2 text-sm text-mist-600">{children}</p>
      </div>
    </div>
  )
}

/** Shown once paid: the booking is confirmed, with the gate code. */
function Confirmed({ booking, spot }) {
  return (
    <div className="mx-auto max-w-xl">
      <div className="card overflow-hidden text-center">
        <div className="bg-gradient-to-br from-emerald-400 to-brand-600 px-6 py-8 text-white">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-white/20">
            <Icon name="checkCircle" className="size-9" />
          </span>
          <h1 className="mt-3 text-2xl font-extrabold">Booking confirmed</h1>
          <p className="font-body mt-1 text-sm text-white/90">
            {[spot.area, spot.district].filter(Boolean).join(', ')} · {when(booking.start)} – {when(booking.end)}
          </p>
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-brand-100">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-mist-600">
              <Icon name="key" className="size-4 text-brand-600" /> Gate code
            </span>
            <span className="font-mono text-2xl font-extrabold tracking-[0.3em] text-brand-800">{booking.otp}</span>
          </div>
          <dl className="font-body grid grid-cols-2 gap-2 text-left text-sm">
            <div className="rounded-xl bg-mist-50 p-3 ring-1 ring-mist-100">
              <dt className="text-xs text-mist-500">Vehicle</dt>
              <dd className="font-mono font-bold text-ink">{booking.vehicleNo}</dd>
            </div>
            <div className="rounded-xl bg-mist-50 p-3 ring-1 ring-mist-100">
              <dt className="text-xs text-mist-500">Paid</dt>
              <dd className="font-bold text-ink">{inr(booking.amount + (booking.driverFee ?? 0))}</dd>
            </div>
          </dl>
          <p className="font-body text-sm text-mist-600">Show the gate code when you arrive. The exact address, entry instructions and directions are in My bookings.</p>
          <Link to="/bookings" replace className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 font-bold">
            <Icon name="ticket" className="size-4" /> View my bookings
          </Link>
        </div>
      </div>
    </div>
  )
}
