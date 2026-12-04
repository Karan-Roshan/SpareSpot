import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { Modal } from '../components/rent-out/ui.jsx'
import { bookingDay, bookingPhase, bookingTimes, cancelBooking, fetchMyBookings, removeBooking } from '../lib/bookingsApi.js'
import { inr } from '../lib/earnings.js'
import { rateBooking } from '../lib/reviewsApi.js'

const tabs = [
  { key: 'upcoming', label: 'Upcoming', dot: 'bg-cyan-400', empty: 'When you book a spot, it will show up here with your gate code.' },
  { key: 'active', label: 'Active', dot: 'bg-emerald-400', empty: 'Bookings you’re parked in right now show up here.' },
  { key: 'past', label: 'Past', dot: 'bg-mist-300', empty: 'Your finished and cancelled bookings show up here.' },
]

export default function MyBookings() {
  const [tab, setTab] = useState('upcoming')
  const [state, setState] = useState({ status: 'loading', bookings: [] })

  useEffect(() => {
    let live = true
    fetchMyBookings()
      .then((bookings) => live && setState({ status: 'ready', bookings }))
      .catch((err) => live && setState({ status: 'error', bookings: [], message: err.message }))
    return () => {
      live = false
    }
  }, [])

  const byTab = { upcoming: [], active: [], past: [] }
  for (const b of state.bookings) byTab[bookingPhase(b)].push(b)
  // Soonest first for what's coming; most recent first for history.
  byTab.upcoming.sort((a, b) => new Date(a.start) - new Date(b.start))
  const shown = byTab[tab]
  const current = tabs.find((t) => t.key === tab)

  return (
    <section className="space-y-6">
      <PageHeader icon="ticket" title="My bookings" subtitle="Your parking bookings, gate codes and directions." />

      <div role="tablist" className="flex w-full rounded-2xl bg-brand-100/60 p-1.5 ring-1 ring-brand-100 sm:inline-flex sm:w-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-sm font-bold transition min-[360px]:gap-2 min-[360px]:px-3 sm:flex-none sm:px-5 ${
              tab === t.key ? 'bg-white text-brand-800 shadow-md shadow-brand-700/10' : 'text-mist-600 hover:text-brand-700'
            }`}
          >
            <span className={`size-2 rounded-full ${t.dot}`} />
            {t.label}
            {state.status === 'ready' && byTab[t.key].length > 0 && (
              <span className="rounded-full bg-brand-600/10 px-1.5 text-xs text-brand-700">{byTab[t.key].length}</span>
            )}
          </button>
        ))}
      </div>

      {state.status === 'loading' ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-brand-50" />
          ))}
        </div>
      ) : state.status === 'error' ? (
        <p className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-700 ring-1 ring-red-200">Couldn’t load your bookings: {state.message}</p>
      ) : shown.length ? (
        <ul className="grid gap-4 lg:grid-cols-2">
          {shown.map((b) => (
            <BookingCard
              key={b._id}
              booking={b}
              phase={tab}
              onCancelled={(refunded) =>
                setState((s) => ({ ...s, bookings: s.bookings.map((x) => (x._id === b._id ? { ...x, status: 'cancelled', refunded } : x)) }))
              }
              onRemoved={() => setState((s) => ({ ...s, bookings: s.bookings.filter((x) => x._id !== b._id) }))}
            />
          ))}
        </ul>
      ) : (
        <div className="card relative overflow-hidden px-6 py-16 text-center">
          <div className="pointer-events-none absolute -top-20 left-1/2 size-64 -translate-x-1/2 rounded-full bg-brand-200/40 blur-3xl" />
          <span className="relative mx-auto grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-100 to-brand-200 text-brand-700 shadow-inner">
            <Icon name="car" className="size-8" />
          </span>
          <h2 className="relative mt-5 text-lg font-bold">No {current.label.toLowerCase()} bookings</h2>
          <p className="font-body relative mx-auto mt-1 max-w-sm text-sm text-mist-600">{current.empty}</p>
          <Link to="/search" className="btn-primary relative mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">
            <Icon name="search" className="size-4" /> Find parking
          </Link>
        </div>
      )}
    </section>
  )
}

function BookingCard({ booking: b, phase, onCancelled, onRemoved }) {
  const spot = b.spotId ?? {}
  const cancelled = b.status === 'cancelled'
  const [lng, lat] = spot.location?.coordinates ?? []
  const address = [spot.address?.line1, spot.address?.building, spot.address?.street].filter(Boolean).join(', ')
  const badge = cancelled
    ? ['Cancelled', 'bg-red-50 text-red-700 ring-1 ring-red-200']
    : {
        upcoming: ['Booked', 'bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200'],
        active: ['Parked now', 'bg-emerald-500 text-white'],
        past: ['Completed', 'bg-mist-100 text-mist-600'],
      }[phase]

  return (
    <li className={`card flex h-full min-w-0 flex-col p-4 ${cancelled ? 'opacity-75' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-100 to-brand-200 text-brand-700">
          <Icon name={spot.type === 'bike' ? 'bike' : 'car'} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="truncate font-bold leading-snug" title={[spot.area, spot.district].filter(Boolean).join(', ')}>
              {[spot.area, spot.district].filter(Boolean).join(', ') || 'Parking space'}
            </p>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${badge[1]}`}>{badge[0]}</span>
          </div>
          {/* The kind of space, e.g. "House Driveway" (the part of the title before " · area") */}
          <p className="font-body mt-0.5 truncate text-sm text-mist-500">{spot.title ? spot.title.split(' · ')[0] : '\u00a0'}</p>
        </div>
      </div>

      <dl className="font-body mt-3 space-y-2 text-sm">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-ink ring-1 ring-brand-100">
            <Icon name="calendar" className="size-4 text-brand-600" />
            {bookingDay(b)}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-ink ring-1 ring-brand-100">
            <Icon name="clock" className="size-4 text-brand-600" />
            {bookingTimes(b)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="car" className="size-4 text-brand-600" />
          <span className="font-mono font-semibold">{b.vehicleNo}</span>
        </div>
      </dl>

      {(phase === 'upcoming' || phase === 'active') && !cancelled && (
        // The address and instructions show in full; Directions sits at the bottom so cards side by side line up.
        <div className="mt-3 flex flex-1 flex-col gap-2 rounded-2xl bg-brand-50/70 p-3 ring-1 ring-brand-100">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-brand-100">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-mist-600">
              <Icon name="key" className="size-4 text-brand-600" /> Gate code
            </span>
            <span className="font-mono text-lg font-extrabold tracking-[0.3em] text-brand-800">{b.otp}</span>
          </div>
          <p className="font-body flex items-start gap-2 text-sm text-mist-700">
            <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-brand-600" />
            <span>{address || 'Address shared by the host'}</span>
          </p>
          <p className="font-body text-sm text-mist-600">
            {spot.accessNotes}
          </p>
          <BookingActions booking={b} spot={spot} className="mt-auto" directions={lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : null}>
            <ManageBooking booking={b} phase={phase} onCancelled={onCancelled} onRemoved={onRemoved} />
          </BookingActions>
        </div>
      )}

      {/* Finished and cancelled bookings: what was paid and a link to the space */}
      {!((phase === 'upcoming' || phase === 'active') && !cancelled) && (
        <BookingActions booking={b} spot={spot} className="mt-3">
          <ManageBooking booking={b} phase={phase} onCancelled={onCancelled} onRemoved={onRemoved} />
        </BookingActions>
      )}

      {b.status === 'completed' && (
        <div className="mt-auto">
          <RateBooking booking={b} />
        </div>
      )}
    </li>
  )
}

/** Bottom row of a booking: what was paid, then "More details" (the space's page) and Directions. */
function BookingActions({ booking: b, spot, directions, className = '', children }) {
  // A cancelled booking shows "Refunded" only if the money actually went back (by the space's policy).
  const cancelled = b.status === 'cancelled' && b.refunded !== false
  return (
    <div className={`flex items-center gap-1 sm:gap-1.5 ${className}`}>
      <span className="mr-auto inline-flex min-w-0 items-center gap-1 rounded-xl bg-white px-2 py-2 text-[13px] sm:px-2.5 whitespace-nowrap ring-1 ring-mist-200">
        <Icon name={cancelled ? 'back' : 'checkCircle'} className={`size-4 ${cancelled ? 'text-mist-400' : 'text-emerald-500'}`} />
        {/* On narrow phones just the tick and the amount, so the whole row fits on one line */}
        <span className="hidden font-semibold text-mist-500 min-[400px]:inline">{cancelled ? 'Refunded' : 'Paid'}</span>
        <span className="font-extrabold text-ink">{inr(b.amount + (b.driverFee ?? 0))}</span>
      </span>
      {spot._id && (
        <Link
          to={`/spots/${spot._id}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2 py-2 text-[13px] sm:px-2.5 font-bold whitespace-nowrap text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
        >
          <Icon name="info" className="hidden size-4 sm:block" /> Details
        </Link>
      )}
      {directions && (
        <a
          href={directions}
          target="_blank"
          rel="noreferrer"
          className="btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-2 py-2 text-[13px] sm:px-2.5 font-bold whitespace-nowrap"
        >
          <Icon name="map" className="hidden size-4 sm:block" /> Directions
        </a>
      )}
      {children}
    </div>
  )
}

const FREE_CANCEL_HOURS = { flexible: 1, moderate: 24, strict: null }

/** "Cancel booking" for upcoming bookings, "Delete" for finished or cancelled ones, each with a confirm step. */
function ManageBooking({ booking: b, phase, onCancelled, onRemoved }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refundable, setRefundable] = useState(false) // worked out when the dialog opens
  const cancelled = b.status === 'cancelled'
  const mode = phase === 'upcoming' && !cancelled ? 'cancel' : phase === 'past' || cancelled ? 'delete' : null
  if (!mode) return null // parked right now: nothing to cancel or delete yet

  const paid = inr(b.amount + (b.driverFee ?? 0))
  const hours = FREE_CANCEL_HOURS[b.spotId?.cancellation ?? 'flexible']
  const place = [b.spotId?.area, b.spotId?.district].filter(Boolean).join(', ') || 'this space'

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      if (mode === 'cancel') onCancelled((await cancelBooking(b._id)).refunded)
      else {
        await removeBooking(b._id)
        onRemoved()
      }
      setOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRefundable(hours != null && new Date(b.start) - Date.now() >= hours * 3_600_000)
          setOpen(true)
        }}
        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2 py-2 text-[13px] sm:px-2.5 font-bold whitespace-nowrap text-red-600 ring-1 ring-red-200 hover:bg-red-50"
      >
        <Icon name={mode === 'cancel' ? 'close' : 'trash'} className="hidden size-4 sm:block" />
        {mode === 'cancel' ? 'Cancel' : 'Delete'}
      </button>
      <Modal
        open={open}
        title={mode === 'cancel' ? 'Cancel this booking?' : 'Delete this booking?'}
        onClose={() => !busy && setOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-bold text-mist-600 hover:bg-mist-100">
              {mode === 'cancel' ? 'Keep booking' : 'Keep it'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={confirm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {busy && <Icon name="spinner" className="size-4 animate-spin" />}
              {mode === 'cancel' ? 'Yes, cancel booking' : 'Delete'}
            </button>
          </div>
        }
      >
        <div className="font-body space-y-3 text-sm text-mist-700">
          {mode === 'cancel' ? (
            <>
              <p>
                Your booking at <span className="font-bold text-ink">{place}</span> on {bookingDay(b)}, {bookingTimes(b)} will be cancelled and the space
                freed for other drivers.
              </p>
              <p
                className={`flex items-start gap-2 rounded-xl p-3 ring-1 ${refundable ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-amber-200'}`}
              >
                <Icon name={refundable ? 'checkCircle' : 'info'} className="mt-0.5 size-4 shrink-0" />
                {refundable
                  ? `You’ll get a full refund of ${paid}.`
                  : `This booking is non-refundable now under the space’s cancellation policy, so the ${paid} you paid won’t be refunded.`}
              </p>
            </>
          ) : (
            <p>
              The booking at <span className="font-bold text-ink">{place}</span> on {bookingDay(b)} will be removed from My bookings. This can’t be undone.
            </p>
          )}
          {error && <p className="text-red-600">{error}</p>}
        </div>
      </Modal>
    </>
  )
}

const STAR_WORDS = ['', 'Poor', 'Below average', 'Average', 'Good', 'Excellent']

/** After a finished booking: the driver's rating of the space, or a short form to give one. */
function RateBooking({ booking }) {
  const [saved, setSaved] = useState(booking.review)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [status, setStatus] = useState({ busy: false, error: '' })

  if (saved) {
    return (
      <div className="mt-3 rounded-2xl bg-amber-50/60 p-3 ring-1 ring-amber-100">
        <p className="flex items-center gap-2 text-sm font-semibold text-mist-600">
          Your rating
          <span className="inline-flex text-amber-400">
            {[1, 2, 3, 4, 5].map((i) => (
              <Icon key={i} name="star" className={`size-4 ${i <= saved.rating ? '' : 'text-mist-200'}`} />
            ))}
          </span>
        </p>
        {saved.comment && <p className="font-body mt-1 text-sm text-mist-700">“{saved.comment}”</p>}
      </div>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!rating) return setStatus({ busy: false, error: 'Tap a star to rate this space' })
    setStatus({ busy: true, error: '' })
    try {
      await rateBooking(booking._id, { rating, comment })
      setSaved({ rating, comment: comment.trim() })
    } catch (err) {
      setStatus({ busy: false, error: err.message })
    }
  }
  const shown = hover || rating
  return (
    <form onSubmit={submit} className="mt-3 rounded-2xl bg-amber-50/60 p-3 ring-1 ring-amber-100">
      <p className="text-sm font-bold text-ink">How was this space?</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={rating === i}
              aria-label={`${i} star${i > 1 ? 's' : ''}`}
              onClick={() => setRating(i)}
              onMouseEnter={() => setHover(i)}
              className="p-0.5 transition active:scale-90"
            >
              <Icon name="star" className={`size-7 ${i <= shown ? 'text-amber-400' : 'text-mist-200'}`} />
            </button>
          ))}
        </div>
        {shown > 0 && <span className="text-sm font-semibold text-mist-600">{STAR_WORDS[shown]}</span>}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Tell other drivers what it was like (optional)"
        className="field font-body mt-3 w-full resize-none px-3 py-2 text-sm"
      />
      {status.error && <p className="font-body mt-2 text-sm text-red-600">{status.error}</p>}
      <button type="submit" disabled={status.busy} className="btn-primary mt-3 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-60">
        {status.busy ? 'Sending…' : 'Submit rating'}
      </button>
    </form>
  )
}
