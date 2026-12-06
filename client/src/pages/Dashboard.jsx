import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DateTimePicker from '../components/DateTimePicker.jsx'
import Icon from '../components/Icon.jsx'
import PlaceSearch from '../components/PlaceSearch.jsx'
import AiSearchDialog from '../components/AiSearchDialog.jsx'
import { filtersToParams } from '../lib/aiApi.js'
import { readJson, writeJson } from '../lib/storage.js'
import ParkingIllustration from '../components/rent-out/ParkingIllustration.jsx'

const SEARCH_KEY = 'sparespot.lastSearch'

/** The remembered search. Times that have already passed are dropped, so fresh ones are used. */
function loadSearch() {
  const s = readJson(SEARCH_KEY, {}) ?? {}
  const now = toLocalInput(new Date())
  if (!s.from || s.from < now) {
    delete s.from
    delete s.until
  }
  if (!s.start || s.start < now.slice(0, 10)) delete s.start
  return s
}

// datetime-local wants "YYYY-MM-DDTHH:mm" in local time. Starts at the next half hour.
const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const nextHalfHour = (addHours = 0) => {
  const d = new Date()
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0)
  d.setHours(d.getHours() + addHours)
  return d
}

const highlights = [
  { icon: 'shield', text: 'Verified hosts' },
  { icon: 'rupee', text: 'Clear, upfront prices' },
  { icon: 'clock', text: 'Book by the hour or month' },
]

const perks = [
  { icon: 'checkCircle', title: 'Spot reserved', body: 'Gate code and directions ready' },
  { icon: 'bolt', title: 'EV charging spaces', body: 'Filter for spots with a charger' },
  { icon: 'pin', title: 'Spaces near you', body: 'Homes, offices and buildings close by' },
  { icon: 'lock', title: 'Gated and secure', body: 'Security details shown on every listing' },
  { icon: 'bike', title: 'Cars and bikes', body: 'Pick a spot that fits your vehicle' },
  { icon: 'wallet', title: 'Cashless payment', body: 'Pay in the app, nothing to pay at the gate' },
]

// Sample reviews for the launch design. Swap these for real ones from your users before going live.
const reviews = [
  { name: 'Priya Sharma', place: 'Sector 24, Gurugram', rating: 5, text: 'I used to circle for twenty minutes every morning. Now my spot is waiting for me, and the gate code was in the app before I arrived.' },
  { name: 'Rahul Mehta', place: 'Sector 62, Noida', rating: 5, text: 'Listing my building space took about five minutes. It now pays for my own fuel every month.' },
  { name: 'Ananya Kapoor', place: 'Sector 54, Gurugram', rating: 4, text: 'Clear directions and a friendly host. Extending my booking when my meeting ran late was easy.' },
  { name: 'Vikram Rathore', place: 'Connaught Place, Delhi', rating: 5, text: 'Cheaper than the mall parking and a short walk to my office. Booking took less than a minute.' },
  { name: 'Sneha Pandey', place: 'Sector 18, Noida', rating: 5, text: 'I like that I can switch my space off on days I need it. The host tools are simple and fair.' },
  { name: 'Arjun Tyagi', place: 'Lajpat Nagar, Delhi', rating: 4, text: 'Safe, covered spot in a residential area. Good communication from the owner throughout.' },
]

const features = [
  {
    icon: 'pin',
    title: 'Parking where you need it',
    points: ['Spaces in homes, offices and buildings near you', 'Compare price, distance and timings at a glance'],
  },
  {
    icon: 'shield',
    title: 'Book with confidence',
    points: ['Every host confirms they have permission to rent out their space', 'See covered, EV and vehicle size details up front'],
  },
  {
    icon: 'map',
    title: 'Arrive and park',
    points: ['Directions and access instructions in one place', 'Pay securely in the app, with no cash at the gate'],
  },
]

export default function Dashboard() {
  return (
    <div className="space-y-16 sm:space-y-20">
      <Hero />
      <Reviews />
      <Features />
      <About />
      <Footer />
    </div>
  )
}

function Hero() {
  return (
    <section>
        <h1 className="text-center text-4xl leading-[1.1] font-extrabold tracking-tight text-ink sm:text-5xl">
          <span className="text-brand-600">The easier way</span> to find parking
        </h1>
        <ul className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-3">
          {highlights.map((h) => (
            <li key={h.text} className="flex items-center gap-2 text-sm font-bold text-ink">
              <span className="grid size-7 place-items-center rounded-full bg-brand-100 text-brand-700">
                <Icon name={h.icon} className="size-4" />
              </span>
              {h.text}
            </li>
          ))}
        </ul>
        <p className="font-body mx-auto mt-5 max-w-3xl text-center text-mist-600 sm:text-lg">
          Reserve a private parking space close to where you are going, from people who have one to spare. No circling, no guesswork, just a spot waiting for you.
        </p>
        <SearchCard />
        <ul className="mx-auto mt-8 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {perks.map((k) => (
            <li key={k.title} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-brand-100">
              <span className="grid size-10 shrink-0 place-items-center text-brand-600">
                <Icon name={k.icon} className="size-6" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">{k.title}</p>
                <p className="font-body text-xs text-mist-500">{k.body}</p>
              </div>
            </li>
          ))}
        </ul>
    </section>
  )
}

const tabs = [
  { key: 'hourly', label: 'Hourly / Daily' },
  { key: 'monthly', label: 'Monthly' },
]

function SearchCard() {
  const navigate = useNavigate()
  // The last search is remembered (in this browser) and filled back in, until the user changes it.
  const [saved] = useState(loadSearch)
  const [tab, setTab] = useState(saved.tab ?? 'hourly')
  const [place, setPlace] = useState(saved.place ?? '')
  const [placeError, setPlaceError] = useState('')
  const placeRef = useRef(null)
  const [picked, setPicked] = useState(saved.picked ?? null)
  const [from, setFrom] = useState(saved.from ?? (() => toLocalInput(nextHalfHour())))
  const [until, setUntil] = useState(saved.until ?? (() => toLocalInput(nextHalfHour(3))))
  const [start, setStart] = useState(saved.start ?? (() => toLocalInput(nextHalfHour()).slice(0, 10)))
  const [months, setMonths] = useState(saved.months ?? '1')

  useEffect(() => {
    writeJson(SEARCH_KEY, { tab, place, picked, from, until, start, months })
  }, [tab, place, picked, from, until, start, months])
  const [earliest] = useState(() => toLocalInput(nextHalfHour()))
  const halfHourAfter = (v) => toLocalInput(new Date(new Date(v).getTime() + 30 * 60000))

  // Moving the start past the end pushes the end out, keeping the same length of stay (3 hours by default).
  const changeFrom = (v) => {
    setFrom(v)
    if (until <= v) setUntil(toLocalInput(new Date(new Date(v).getTime() + 3 * 3600000)))
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!place.trim()) {
      setPlaceError('Please tell us where you would like to park.')
      placeRef.current?.focus()
      return
    }
    const params = new URLSearchParams(
      tab === 'hourly' ? { type: tab, q: place, from, until } : { type: tab, q: place, start, months },
    )
    // A picked suggestion also carries its pincode and map position, so search can skip geocoding.
    if (picked?.pincode) params.set('pin', picked.pincode)
    if (picked?.lat != null) params.set('lat', picked.lat)
    if (picked?.lng != null) params.set('lng', picked.lng)
    navigate(`/search?${params}`)
  }

  // AI search: the AI reads the sentence, the remembered search is updated to match, then the results open.
  const onAiSearch = (s) => {
    const base =
      s.type === 'monthly' ? { type: 'monthly', start: s.start, months: String(s.months) } : { type: 'hourly', from: s.from, until: s.until }
    const params = new URLSearchParams({ ...base, ...(s.place ? { q: s.place } : {}), ...filtersToParams(s.filters, s.summary) })
    writeJson(SEARCH_KEY, {
      tab: s.type,
      place: s.place ?? place,
      picked: null,
      from: s.from ?? from,
      until: s.until ?? until,
      start: s.start ?? start,
      months: s.months ? String(s.months) : months,
    })
    navigate(`/search?${params}`)
  }

  // "Search with AI" beside Park at opens a dialog where the driver describes what they need
  // (components/AiSearchDialog.jsx). Park at itself is only for typing a location by hand.
  const [aiOpen, setAiOpen] = useState(false)

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto mt-8 max-w-2xl rounded-3xl bg-white p-4 shadow-xl ring-4 shadow-brand-900/10 ring-mist-100 sm:p-6">
      <div role="tablist" className="grid grid-cols-2 gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-3 py-3 text-sm font-bold transition ${
              tab === t.key ? 'bg-brand-100 text-brand-800' : 'bg-mist-50 text-mist-600 hover:bg-mist-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
      <div className="sm:col-span-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <PlaceSearch
              value={place}
              onChange={(v) => {
                setPlace(v)
                if (placeError) setPlaceError('')
              }}
              onSelect={setPicked}
              error={placeError}
              inputRef={placeRef}
            />
          </div>
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            aria-haspopup="dialog"
            title="Describe what you need in your own words, and AI finds it"
            className="flex h-[3.75rem] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 px-3 text-sm font-bold text-white shadow-md transition hover:from-brand-500 hover:to-brand-700 disabled:opacity-70 sm:px-4"
          >
            <Icon name="sparkles" className="size-5" />
            <span className="hidden sm:inline">Search with AI</span>
            <span className="sm:hidden">AI</span>
          </button>
        </div>
      </div>
      <AiSearchDialog open={aiOpen} onClose={() => setAiOpen(false)} onResult={onAiSearch} />

      {tab === 'hourly' ? (
        <>
          <DateTimePicker label="From" value={from} min={earliest} onChange={changeFrom} />
          <Icon name="arrow" className="mx-auto size-5 rotate-90 text-mist-400 sm:rotate-0" />
          <DateTimePicker label="Until" value={until} min={halfHourAfter(from)} rangeStart={from} onChange={setUntil} align="right" />
        </>
      ) : (
        <>
          <DateTimePicker label="Starting" value={start} min={earliest.slice(0, 10)} withTime={false} onChange={setStart} />
          <span className="hidden sm:block" />
          <label className="field block px-4 py-2.5">
            <span className="block text-xs font-semibold text-brand-600">For</span>
            <select value={months} onChange={(e) => setMonths(e.target.value)} className="w-full bg-transparent font-semibold text-ink outline-none">
              {[1, 3, 6, 12].map((m) => (
                <option key={m} value={m}>
                  {m} month{m > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      <button type="submit" className="btn-primary flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-bold sm:col-span-3">
        <Icon name="search" className="size-5" /> Show parking spaces
      </button>
      </div>
    </form>
  )
}


function Stars({ rating, className = 'size-4' }) {
  return (
    <span className="flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" className={`${className} ${i <= rating ? 'text-amber-400' : 'text-mist-200'}`} />
      ))}
    </span>
  )
}

function Reviews() {
  return (
    <section aria-labelledby="reviews-title" className="relative left-1/2 w-dvw -translate-x-1/2 border-y border-brand-100 bg-white/60 py-5">
      <div className="flex flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
        <div className="shrink-0 lg:w-52">
          <h2 id="reviews-title" className="text-lg font-extrabold text-ink">
            Loved by drivers and hosts
          </h2>
          <div className="mt-2 flex items-center gap-2">
            <Stars rating={5} className="size-5" />
          </div>
          <p className="font-body mt-2 text-sm text-mist-500">What people say after parking with SpareSpot.</p>
        </div>

        <div className="marquee relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
          <ul className="marquee-track flex w-max gap-4">
            {[...reviews, ...reviews].map((r, i) => (
              <li key={i} aria-hidden={i >= reviews.length} className="w-64 shrink-0 rounded-2xl bg-white p-4 ring-1 ring-brand-100">
                <Stars rating={r.rating} />
                <p className="font-body mt-2 line-clamp-3 text-sm text-mist-700">“{r.text}”</p>
                <p className="mt-2 text-sm font-bold text-ink">
                  {r.name}
                </p>
                <p className="font-body text-sm text-mist-500">{r.place}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function SectionTitle({ eyebrow, children, sub }) {
  return (
    <div className="max-w-2xl">
      {eyebrow && <p className="text-sm font-bold tracking-[0.14em] text-brand-600 uppercase">{eyebrow}</p>}
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{children}</h2>
      {sub && <p className="font-body mt-3 text-mist-600 sm:text-lg">{sub}</p>}
    </div>
  )
}

function Features() {
  return (
    <section aria-label="Features">
      <SectionTitle>
        Parking <span className="text-brand-600">made easy</span>
      </SectionTitle>
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {features.map((f) => (
          <article key={f.title} className="overflow-hidden rounded-2xl bg-white ring-1 ring-brand-100">
            <div className="grid h-40 place-items-center bg-brand-50">
              <span className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-600/30">
                <Icon name={f.icon} className="size-8" />
              </span>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-bold text-ink">{f.title}</h3>
              <ul className="mt-3 space-y-2">
                {f.points.map((p) => (
                  <li key={p} className="font-body flex gap-2 text-sm text-mist-700">
                    <Icon name="checkCircle" className="mt-0.5 size-4 shrink-0 text-brand-500" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

const story = [
  { icon: 'parking', title: 'Owners share', body: 'An empty driveway, basement or office bay goes on SpareSpot.' },
  { icon: 'car', title: 'Drivers book', body: 'Someone nearby reserves it for exactly the time they need.' },
  { icon: 'heart', title: 'Everyone gains', body: 'Extra income for owners, calmer streets for the neighbourhood.' },
]

function About() {
  return (
    <section
      aria-labelledby="about-title"
      className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-50 via-white to-accent-50 p-6 ring-1 ring-brand-100 sm:p-10 lg:p-12"
    >
      <div className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 -bottom-24 size-72 rounded-full bg-accent-200/40 blur-3xl" />

      <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold tracking-[0.14em] text-brand-700 uppercase ring-1 ring-brand-100">
            <Icon name="sparkles" className="size-4 text-brand-500" /> About us
          </p>
          <h2 id="about-title" className="mt-4 text-3xl leading-tight font-extrabold tracking-tight text-ink sm:text-4xl">
            Making good use of the <span className="text-brand-600">spaces we already have</span>
          </h2>
          <p className="font-body mt-5 text-mist-600 sm:text-lg">
            Our cities have plenty of parking. Much of it simply sits empty behind a gate while people drive in circles outside.
          </p>
          <blockquote className="font-body mt-5 border-l-4 border-brand-400 pl-4 text-lg leading-relaxed font-medium text-mist-800 sm:text-xl">
            SpareSpot connects the two: owners share spaces they are not using, and drivers book them for exactly the time they need.
          </blockquote>
        </div>

        <div className="rounded-3xl bg-white/80 p-6 shadow-xl ring-1 shadow-brand-900/10 ring-brand-100 backdrop-blur">
          <ParkingIllustration className="mx-auto w-full max-w-sm" />
        </div>
      </div>

      <ol className="relative mt-10 grid gap-4 md:grid-cols-3">
        {story.map((s, i) => (
          <li key={s.title} className="flex gap-4 rounded-2xl bg-white/80 p-5 ring-1 ring-brand-100 backdrop-blur">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-600/30">
              <Icon name={s.icon} className="size-6" />
            </span>
            <div>
              <p className="text-xs font-bold text-brand-600">Step {i + 1}</p>
              <p className="font-bold text-ink">{s.title}</p>
              <p className="font-body mt-1 text-sm text-mist-600">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

const YEAR = new Date().getFullYear()

function Footer() {
  return (
    <footer className="-mx-4 -mb-12 border-t border-brand-100 px-4 pt-6 pb-12 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <p className="font-body text-center text-xs text-mist-500">© {YEAR} SpareSpot. All rights reserved.</p>
    </footer>
  )
}
