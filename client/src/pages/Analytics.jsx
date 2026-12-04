import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import RatingPill from '../components/RatingPill.jsx'
import Pagination from '../components/Pagination.jsx'
import SmoothHeight from '../components/SmoothHeight.jsx'
import { inr } from '../lib/earnings.js'
import { listingTitle } from '../lib/listingRules.js'
import { bookingDay, bookingPhase, bookingTimes, earnedThisMonth, fetchHostBookings, fetchMyBookings, spentThisMonth } from '../lib/bookingsApi.js'
import { fetchDraft, fetchMyListings } from '../lib/listingsApi.js'
import { ratesText } from '../lib/spotsApi.js'
import { titleParts } from '../lib/spaceTitle.js'
import { MySpacePanel } from '../components/MySpaceDetails.jsx'
import { toMySpot } from '../lib/mySpaces.js'

// The summary cards: label, the number, and one line of context under it.
const stats = [
  { id: 'upcoming', label: 'Upcoming bookings', icon: 'ticket', tint: 'bg-cyan-50 text-cyan-600 ring-cyan-100' },
  { id: 'spent', label: 'Spent this month', icon: 'wallet', tint: 'bg-brand-50 text-brand-600 ring-brand-100' },
  { id: 'spaces', label: 'Spaces listed', icon: 'garage', tint: 'bg-accent-50 text-accent-600 ring-accent-100' },
  { id: 'earned', label: 'Earned this month', icon: 'rupee', tint: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
]
const monthName = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' })
const inMonth = (date, ref) => {
  const d = new Date(date)
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth()
}

// The two halves of the page: what I booked as a driver, and the spaces I rent out as a host.
const VIEWS = [
  {
    key: 'bookings',
    label: 'My bookings',
    icon: 'ticket',
    stats: ['upcoming', 'spent'],
  },
  {
    key: 'spaces',
    label: 'My spaces listed',
    icon: 'garage',
    stats: ['spaces', 'earned'],
  },
]

export default function Analytics() {
  // The open tab lives in the address (replacing the entry), so a refresh or Back keeps it.
  const [params, setParams] = useSearchParams()
  const view = VIEWS.find((v) => v.key === params.get('view')) ?? VIEWS[0]
  const openView = (key) => setParams(key === VIEWS[0].key ? {} : { view: key }, { replace: true })

  // My spaces, from the server
  const [spaces, setSpaces] = useState({
    status: 'loading',
    listings: [],
    draft: null,
  })
  useEffect(() => {
    let live = true
    Promise.all([fetchMyListings(), fetchDraft()])
      .then(([listings, draft]) => live && setSpaces({ status: 'ready', listings, draft }))
      .catch(
        (err) =>
          live &&
          setSpaces({
            status: 'error',
            listings: [],
            draft: null,
            message: err.message,
          }),
      )
    return () => {
      live = false
    }
  }, [])
  const { listings, draft } = spaces
  // The space opened in the pop-up (clicking a card in My spaces)
  const [openSpaceId, setOpenSpaceId] = useState(null)
  const openSpace = listings.find((l) => l.id === openSpaceId)
  const hasDraft = !!draft?.pincode

  // Bookings I made, and bookings on my spaces
  const [bookings, setBookings] = useState({
    status: 'loading',
    mine: [],
    hosting: [],
  })
  useEffect(() => {
    let live = true
    Promise.all([fetchMyBookings(), fetchHostBookings()])
      .then(([mine, hosting]) => live && setBookings({ status: 'ready', mine, hosting }))
      .catch(
        (err) =>
          live &&
          setBookings({
            status: 'error',
            mine: [],
            hosting: [],
            message: err.message,
          }),
      )
    return () => {
      live = false
    }
  }, [])
  const nextUp = bookings.mine.filter((b) => bookingPhase(b) !== 'past').sort((a, b) => new Date(a.start) - new Date(b.start))
  const values = {
    upcoming: nextUp.filter((b) => bookingPhase(b) === 'upcoming').length,
    spent: inr(spentThisMonth(bookings.mine)),
    spaces: listings.length,
    earned: inr(earnedThisMonth(bookings.hosting)),
  }
  // One line of context per card
  const [now] = useState(() => new Date())
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const nextBooking = nextUp.find((b) => bookingPhase(b) === 'upcoming')
  const spentCount = bookings.mine.filter((b) => b.status !== 'cancelled' && inMonth(b.start, now)).length
  const liveCount = listings.filter((l) => l.status !== 'rejected').length
  const spotCount = listings.reduce((n, l) => n + (l.count ?? 1), 0)
  const earnedNow = earnedThisMonth(bookings.hosting)
  const earnedLast = bookings.hosting
    .filter((b) => b.status !== 'cancelled' && bookingPhase(b) === 'past' && inMonth(b.start, lastMonth))
    .reduce((n, b) => n + b.hostEarning, 0)
  const change = earnedLast ? Math.round(((earnedNow - earnedLast) / earnedLast) * 100) : null
  const notes = {
    upcoming: nextBooking ? `Next on ${bookingDay(nextBooking)}` : 'Nothing booked yet',
    spent: `${spentCount} booking${spentCount === 1 ? '' : 's'} in ${monthName.format(now)}`,
    spaces: `${liveCount} live · ${spotCount} parking spot${spotCount === 1 ? '' : 's'}`,
    earned:
      change == null
        ? `Nothing earned in ${monthName.format(lastMonth)}`
        : { up: change >= 0, text: `${change >= 0 ? '+' : ''}${change}% vs ${monthName.format(lastMonth)}` },
  }
  const loading = {
    spaces: spaces.status === 'loading',
    upcoming: bookings.status === 'loading',
    spent: bookings.status === 'loading',
    earned: bookings.status === 'loading',
  }

  return (
    <div className="space-y-6">
      <PageHeader icon="overview" title="Bookings &amp; Spaces" />
      <SpaceDialog spot={openSpace ? toMySpot(openSpace) : null} onClose={() => setOpenSpaceId(null)} />

      <ViewSwitch view={view.key} onChange={openView} />

      <dl className="grid grid-cols-2 gap-3 sm:gap-4">
        {stats
          .filter((s) => view.stats.includes(s.id))
          .map((s) => (
            <div key={s.label} className="card flex items-start justify-between gap-3 p-4 sm:p-5">
              <div className="min-w-0">
                <dt className="text-xs font-semibold tracking-wide text-mist-500 uppercase">{s.label}</dt>
                <dd className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums sm:text-3xl">{loading[s.id] ? '…' : values[s.id]}</dd>
                {!loading[s.id] && <StatNote note={notes[s.id]} />}
              </div>
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ring-1 sm:size-11 ${s.tint}`}>
                <Icon name={s.icon} className="size-5" />
              </span>
            </div>
          ))}
      </dl>

      {view.key === 'bookings' && (
        <Panel title="Upcoming bookings" icon="ticket" action={{ to: '/bookings', label: 'View all' }}>
          {bookings.status === 'loading' ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-brand-50" />
              ))}
            </div>
          ) : nextUp.length ? (
            <ul className="space-y-3">
              {nextUp.slice(0, 3).map((b) => (
                <li key={b._id} className="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-brand-100 sm:items-center sm:gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-50 to-brand-100 text-brand-700">
                    <Icon name="car" className="size-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* Full name and type on phones; one line each on wider screens */}
                    <p className="leading-snug font-bold sm:truncate">{titleParts(b.spotId?.title).place}</p>
                    <p className="font-body text-sm text-mist-500 sm:truncate">{titleParts(b.spotId?.title).type}</p>
                    {/* Date and time as two separate chips, like My bookings */}
                    <div className="mt-1.5 flex flex-wrap gap-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-ink ring-1 ring-brand-100">
                        <Icon name="calendar" className="size-4 text-brand-600" />
                        {bookingDay(b)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 font-semibold text-ink ring-1 ring-brand-100">
                        <Icon name="clock" className="size-4 shrink-0 text-brand-600" />
                        <span className="whitespace-nowrap">{bookingTimes(b)}</span>
                      </span>
                    </div>
                  </div>
                  {bookingPhase(b) === 'active' ? (
                    <span className="shrink-0 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">Parked now</span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
                      Code <span className="font-mono">{b.otp}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="car" title="No upcoming bookings" body="Your next booking, gate code and directions will show here.">
              <Link to="/search" className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold">
                Find parking <Icon name="arrow" className="size-4" />
              </Link>
            </Empty>
          )}
        </Panel>
      )}

      {view.key === 'spaces' && (
        <>
          <Panel
            title="My spaces"
            icon="garage"
            action={{
              to: '/rent-out',
              label: hasDraft ? 'Continue listing' : '+ Add a space',
            }}
            extra={
              listings.length > 0 && (
                <Link
                  to="/analytics/map"
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white shadow-sm hover:bg-brand-700"
                >
                  <Icon name="map" className="size-3.5" /> See all on map
                </Link>
              )
            }
          >
            {spaces.status === 'loading' ? (
              <div className="space-y-3">
                {[0, 1].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-2xl bg-brand-50" />
                ))}
              </div>
            ) : spaces.status === 'error' ? (
              <p className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-700 ring-1 ring-red-200">Couldn’t load your spaces: {spaces.message}</p>
            ) : listings.length || hasDraft ? (
              <ul className="space-y-3">
                {hasDraft && (
                  <li>
                    <Link
                      to="/rent-out"
                      className="group flex items-center gap-4 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 p-3 transition hover:border-brand-400"
                    >
                      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
                        <Icon name="pencil" className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{listingTitle(draft) ? titleParts(listingTitle(draft)).place : 'New space'}</p>
                        <p className="font-body truncate text-sm text-mist-500">
                          {[titleParts(listingTitle(draft)).type, `Draft · step ${(draft.step ?? 0) + 1} of 6`].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span className="hidden shrink-0 items-center gap-1 text-sm font-bold text-brand-700 sm:flex">
                        Continue <Icon name="arrow" className="size-4 transition group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </li>
                )}
                {listings.slice(0, 5).map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => setOpenSpaceId(l.id)}
                      aria-label={`Open details of ${titleParts(l.title).place}`}
                      className="flex w-full items-center gap-4 rounded-2xl bg-white p-3 text-left ring-1 ring-brand-100 transition hover:shadow-md hover:ring-brand-300"
                    >
                      <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-100 to-brand-200 text-brand-600">
                        {l.cover ? <img src={l.cover} alt="" className="h-full w-full object-cover" /> : <Icon name="parking" className="size-6" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{titleParts(l.title).place}</p>
                        <p className="font-body truncate text-sm text-mist-600">{titleParts(l.title).type}</p>
                        <p className="font-body truncate text-sm text-mist-500">
                          {l.count} space{l.count > 1 ? 's' : ''} · {ratesText(l.prices)} · {l.pincode}
                        </p>
                        <RatingPill rating={l.rating} count={l.reviewCount} className="mt-1" />
                      </div>
                      <StatusPill status={l.status} />
                    </button>
                  </li>
                ))}
                {/* Only the latest 5 here; the rest are on the map page */}
                {listings.length > 5 && (
                  <li>
                    <Link
                      to="/analytics/map"
                      className="flex items-center justify-center gap-2 rounded-2xl bg-brand-50 py-3 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100"
                    >
                      See all {listings.length} spaces <Icon name="arrow" className="size-4" />
                    </Link>
                  </li>
                )}
              </ul>
            ) : (
              <Empty icon="parking" title="You haven’t listed a space yet" body="Set the hours it’s free and your price. Switch it on or off any time.">
                <Link
                  to="/rent-out"
                  className="inline-flex items-center gap-2 rounded-xl bg-accent-400 px-4 py-2 text-sm font-bold text-brand-950 shadow-md shadow-accent-500/25 hover:bg-accent-300"
                >
                  Rent out my space <Icon name="arrow" className="size-4" />
                </Link>
              </Empty>
            )}
          </Panel>

          <HostBookings bookings={bookings} />
        </>
      )}
    </div>
  )
}

/** Two tabs: My bookings | My spaces listed. */
function ViewSwitch({ view, onChange }) {
  const tab = (active) =>
    `flex flex-1 items-center justify-center gap-2.5 rounded-xl py-3.5 text-base font-bold transition ${active ? 'bg-white text-brand-800 shadow-sm ring-1 ring-brand-100' : 'text-mist-500 hover:text-brand-700'}`
  return (
    <div role="tablist" aria-label="Bookings and spaces" className="flex w-full gap-1.5 rounded-2xl bg-mist-100 p-1.5">
      {VIEWS.map((v) => (
        <button key={v.key} type="button" role="tab" aria-selected={view === v.key} onClick={() => onChange(v.key)} className={tab(view === v.key)}>
          <Icon name={v.icon} className="size-5" />
          {v.label}
        </button>
      ))}
    </div>
  )
}

/** The latest bookings drivers made on my spaces, with what each one earns me. */
// Filters for the bookings on my spaces. The chosen one lives in the address, so Back and refresh keep it.
const HOST_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'active', label: 'Parked now' },
  { key: 'past', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]
const hostPhase = (b) => (b.status === 'cancelled' ? 'cancelled' : bookingPhase(b))

/**
 * A fixed-width "Filter" button (it never changes size) showing the active filter. Tapping it opens a small
 * menu of filters with their counts; picking one applies it and closes the menu.
 */
function FilterMenu({ filters, value, counts, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  // Close on a tap outside or Escape.
  useEffect(() => {
    if (!open) return
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const active = filters.find((f) => f.key === value)
  const filtered = value !== filters[0].key
  return (
    <div ref={ref} className="relative shrink-0 sm:w-52">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Filter bookings: ${active.label}`}
        className={`flex w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 transition ${
          open || filtered ? 'ring-brand-400' : 'ring-brand-100 hover:ring-brand-300'
        }`}
      >
        <Icon name="filter" className="size-4 shrink-0 text-brand-600" />
        {/* On phones just the icon and the chosen filter, so the header fits beside the title */}
        <span className="hidden font-bold text-ink sm:inline">Filter</span>
        <span className="min-w-0 flex-1 truncate text-right font-semibold text-brand-700">{active.label}</span>
        <Icon name="chevron" className={`size-4 shrink-0 text-mist-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-52 rounded-2xl sm:w-full bg-white p-1.5 shadow-xl ring-1 shadow-brand-900/10 ring-brand-100">
          <p className="px-3 pt-1.5 pb-1 text-xs font-bold tracking-wide text-mist-400 uppercase">Show</p>
          {filters.map((f) => {
            const on = f.key === value
            return (
              <button
                key={f.key}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                onClick={() => {
                  onChange(f.key)
                  setOpen(false)
                }}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${on ? 'bg-brand-50 text-brand-800' : 'text-ink hover:bg-mist-50'}`}
              >
                <span className="flex-1">{f.label}</span>
                <span className="rounded-full bg-mist-100 px-1.5 text-xs font-bold text-mist-500">{counts[f.key]}</span>
                <Icon name="check" className={`size-4 text-brand-600 ${on ? '' : 'invisible'}`} />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

const HOST_PAGE_SIZE = 10

function HostBookings({ bookings }) {
  const [params, setParams] = useSearchParams()
  const listTop = useRef(null)
  const [leaving, setLeaving] = useState(false) // the current page is fading out before the next one comes in
  if (bookings.status !== 'ready' || !bookings.hosting.length) return null
  const list = [...bookings.hosting].sort((a, b) => new Date(b.start) - new Date(a.start))
  const counts = Object.fromEntries(HOST_FILTERS.map((f) => [f.key, f.key === 'all' ? list.length : list.filter((b) => hostPhase(b) === f.key).length]))
  const filter = HOST_FILTERS.some((f) => f.key === params.get('show')) ? params.get('show') : 'all'
  const setFilter = (key) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (key === 'all') next.delete('show')
        else next.set('show', key)
        next.delete('page') // a new filter starts on page 1
        return next
      },
      { replace: true },
    )
  const shown = filter === 'all' ? list : list.filter((b) => hostPhase(b) === filter)
  // Ten at a time; the page lives in the address too, so Back and refresh keep it.
  const pages = Math.max(1, Math.ceil(shown.length / HOST_PAGE_SIZE))
  const page = Math.min(pages, Math.max(1, Number(params.get('page')) || 1))
  const first = (page - 1) * HOST_PAGE_SIZE
  const pageItems = shown.slice(first, first + HOST_PAGE_SIZE)
  // Changing page: the cards fade out while the list scrolls back into view, then the next page fades in
  // card by card as the list eases to its new height. Reduced motion switches straight away.
  const setPage = (n) => {
    if (n === page || leaving) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const top = listTop.current?.getBoundingClientRect().top
    if (top != null && top < 80) listTop.current.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    const go = () => {
      setParams(
        (p) => {
          const next = new URLSearchParams(p)
          if (n === 1) next.delete('page')
          else next.set('page', String(n))
          return next
        },
        { replace: true },
      )
      setLeaving(false)
    }
    if (still) return go()
    setLeaving(true)
    setTimeout(go, 220)
  }
  const tag = {
    upcoming: ['Upcoming', 'bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200'],
    active: ['Parked now', 'bg-emerald-500 text-white'],
    past: ['Completed', 'bg-mist-100 text-mist-600'],
    cancelled: ['Cancelled', 'bg-red-50 text-red-700 ring-1 ring-red-200'],
  }
  return (
    <Panel title="Bookings on your spaces" icon="rupee" extra={<FilterMenu filters={HOST_FILTERS} value={filter} counts={counts} onChange={setFilter} />}>
      <p className="font-body -mt-2 mb-3 text-sm text-mist-500">
        {/* How many bookings the chosen filter shows: all of them, or just the upcoming / completed / cancelled ones */}
        <span className="font-bold text-ink">{shown.length}</span>{' '}
        {filter === 'all' ? '' : `${HOST_FILTERS.find((f) => f.key === filter).label.toLowerCase()} `}
        {shown.length === 1 ? 'booking' : 'bookings'}
        {pages > 1 && (
          <>
            {' '}
            · showing {first + 1}–{first + pageItems.length}
          </>
        )}
      </p>
      <div ref={listTop} className="scroll-mt-24" />
      {/* Changing the filter slides the list to its new height and fades the cards in, instead of the page jumping. */}
      <SmoothHeight className="-m-2" innerClassName="p-2">
        {shown.length ? (
          <ul key={`${filter}-${page}`} className={`grid grid-cols-1 gap-3 transition duration-200 ease-out ${leaving ? 'translate-y-1 opacity-0' : ''}`}>
            {pageItems.map((b, i) => {
              const [label, style] = tag[hostPhase(b)]
              const cancelled = b.status === 'cancelled'
              return (
                <li
                  key={b._id}
                  className={`filter-in @container rounded-2xl bg-white p-4 ring-1 ring-brand-100 transition hover:shadow-md hover:ring-brand-200 ${cancelled ? 'opacity-70' : ''}`}
                  style={{ '--d': `${Math.min(i, 8) * 40}ms` }}
                >
                  {/* Space, status and what it earns me */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 text-brand-700">
                      <Icon name={b.spotId?.type === 'bike' ? 'bike' : 'car'} className="size-5" />
                    </span>
                    <div className="min-w-[9rem] flex-1">
                      <p className="truncate font-bold">{titleParts(b.spotId?.title).place}</p>
                      <p className="font-body truncate text-sm text-mist-500">{titleParts(b.spotId?.title).type}</p>
                    </div>
                    {/* Status, then what this booking earns me on one line in a tinted box */}
                    <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${style}`}>{label}</span>
                      <p
                        className={`flex shrink-0 items-baseline gap-1.5 rounded-xl px-3 py-1.5 whitespace-nowrap ring-1 ${cancelled ? 'bg-mist-50 ring-mist-100' : 'bg-emerald-50 ring-emerald-100'}`}
                      >
                        <span className="font-body text-xs font-semibold text-mist-500">You earn</span>
                        <span className={`text-lg leading-tight font-extrabold ${cancelled ? 'text-mist-400 line-through' : 'text-emerald-700'}`}>
                          {inr(b.hostEarning)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Driver, vehicle, date and time in one row whenever the card is wide enough (two rows on a phone) */}
                  <dl className="mt-3 grid grid-cols-1 gap-2 @sm:grid-cols-2 @md:grid-cols-[repeat(3,minmax(max-content,1fr))_minmax(max-content,1.35fr)]">
                    <InfoBox label="Driver">
                      <span className="truncate">{b.driver?.firstName ?? 'Driver'}</span>
                    </InfoBox>
                    <InfoBox label="Vehicle">
                      <span className="truncate rounded-md bg-white px-1.5 py-0.5 font-mono text-xs font-bold tracking-wider text-ink ring-1 ring-mist-300">
                        {b.vehicleNo}
                      </span>
                    </InfoBox>
                    <InfoBox label="Date">
                      <span className="whitespace-nowrap">{bookingDay(b)}</span>
                    </InfoBox>
                    <InfoBox label="Time">
                      <span className="@md:whitespace-nowrap">{bookingTimes(b)}</span>
                    </InfoBox>
                  </dl>
                </li>
              )
            })}
          </ul>
        ) : (
          <p key={filter} className="filter-in font-body py-6 text-center text-sm text-mist-500">
            No {HOST_FILTERS.find((f) => f.key === filter).label.toLowerCase()} bookings.
          </p>
        )}
        <Pagination page={page} pages={pages} onChange={setPage} className="mt-4" />
      </SmoothHeight>
    </Panel>
  )
}

/** A small labelled box on a booking card. */
function InfoBox({ label, children }) {
  return (
    // Label and value side by side on one line ("Driver  Aman"); the value never wraps onto a second line.
    <div className="flex min-w-0 items-center gap-2 rounded-xl bg-mist-50 px-3 py-2 ring-1 ring-mist-100">
      <dt className="shrink-0 text-[11px] font-semibold text-mist-500">{label}</dt>
      <dd className="-my-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden px-px py-0.5 text-sm font-semibold whitespace-nowrap text-ink">{children}</dd>
    </div>
  )
}

function Panel({ title, icon, action, extra, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-bold">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-100">
            <Icon name={icon} className="size-4.5" />
          </span>
          {title}
        </h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {extra}
          {action && (
            <Link to={action.to} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100">
              {action.label}
            </Link>
          )}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function Empty({ icon, title, body, children }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-brand-100 bg-gradient-to-b from-brand-50/60 to-transparent px-4 py-10 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-100 to-brand-200/70 text-brand-700 shadow-inner">
        <Icon name={icon} className="size-7" />
      </span>
      <p className="mt-4 font-bold">{title}</p>
      <p className="font-body mx-auto mt-1 max-w-sm text-sm text-mist-500">{body}</p>
      <div className="mt-5">{children}</div>
    </div>
  )
}

function StatusPill({ status }) {
  const styles = {
    pending: ['Live', 'bg-brand-600 text-white'],
    approved: ['Live', 'bg-brand-600 text-white'],
    rejected: ['Taken down', 'bg-red-50 text-red-700 ring-1 ring-red-200'],
  }
  const [label, cls] = styles[status] ?? styles.pending
  return <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${cls}`}>{label}</span>
}

/** One of my spaces, in full, in a pop-up over the page. Esc, the close button or a click outside closes it. */
function SpaceDialog({ spot, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (spot && !d.open) d.showModal()
    if (!spot && d.open) d.close()
  }, [spot])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={spot ? `Details of ${spot.area || spot.title}` : undefined}
      className="m-auto max-h-[90dvh] w-[min(100%-2rem,30rem)] overflow-y-auto rounded-2xl bg-transparent p-0 shadow-2xl shadow-brand-950/30 backdrop:bg-brand-950/45 backdrop:backdrop-blur-sm"
    >
      {spot && <MySpacePanel key={spot.id} spot={spot} onBack={onClose} backLabel="Close" backIcon="close" />}
    </dialog>
  )
}

/** The small line under a summary number; earnings show a green or red change against last month. */
function StatNote({ note }) {
  if (typeof note === 'string') return <p className="font-body mt-1 truncate text-xs text-mist-500 sm:text-sm">{note}</p>
  return (
    <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm">
      <span className={`grid size-5 place-items-center rounded-md ${note.up ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
        <Icon name="arrow" className={`size-3.5 ${note.up ? '-rotate-45' : 'rotate-45'}`} />
      </span>
      <span className={`font-semibold ${note.up ? 'text-emerald-700' : 'text-red-700'}`}>{note.text}</span>
    </p>
  )
}
