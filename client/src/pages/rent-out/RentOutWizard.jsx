import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../../components/Icon.jsx'
import Logo from '../../components/Logo.jsx'
import ParkingIllustration from '../../components/rent-out/ParkingIllustration.jsx'
import { StepOpenedAt } from '../../components/rent-out/stepContext.js'
import { Note } from '../../components/rent-out/ui.jsx'
import { fetchDraft, saveDraft, saveDraftOnExit, submitListing } from '../../lib/listingsApi.js'
import {
  effectivePrices,
  isAvailabilityComplete,
  isLocationComplete,
  isPricingComplete,
  isReviewComplete,
  isSpaceComplete,
  isVehicleComplete,
  listingTitle,
  todayIso,
} from '../../lib/listingRules.js'
import StepAvailability from './steps/StepAvailability.jsx'
import StepLocation from './steps/StepLocation.jsx'
import StepPricing from './steps/StepPricing.jsx'
import StepReview from './steps/StepReview.jsx'
import StepSpace from './steps/StepSpace.jsx'
import StepVehicle from './steps/StepVehicle.jsx'
import { titleParts } from '../../lib/spaceTitle.js'

const STEPS = [
  { title: 'Your space', heading: ['Tell us a little about', 'your space'], Component: StepSpace, done: isSpaceComplete },
  { title: 'Vehicle & EV', heading: ['What can park in', 'your space?'], Component: StepVehicle, done: isVehicleComplete },
  { title: 'Availability', heading: ['When is your space', 'free?'], Component: StepAvailability, done: isAvailabilityComplete },
  { title: 'Pricing', heading: ['Set a price that', 'works for you'], Component: StepPricing, done: isPricingComplete },
  { title: 'Location & photos', heading: ['Show drivers', 'where to park'], Component: StepLocation, done: isLocationComplete },
  { title: 'Review', heading: ['Almost there —', 'take a look'], Component: StepReview, done: isReviewComplete },
]
const LAST = STEPS.length - 1

/** Loads the saved draft from the server, then shows the wizard. */
export default function RentOutWizard() {
  const [state, setState] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    fetchDraft()
      .then((draft) => live && setState({ status: 'ready', draft: draft ?? { count: 1 } }))
      .catch((err) => live && setState({ status: 'error', message: err.message }))
    return () => {
      live = false
    }
  }, [attempt])

  if (state.status === 'ready') return <Wizard initialDraft={state.draft} />
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      {state.status === 'loading' ? (
        <p className="font-body flex items-center gap-2 text-mist-500">
          <Icon name="spinner" className="size-5 animate-spin text-brand-500" /> Loading your listing…
        </p>
      ) : (
        <div className="card max-w-sm p-6 text-center">
          <p className="font-bold">Couldn’t load your listing</p>
          <p className="font-body mt-1 text-sm text-mist-600">{state.message}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link to="/" className="rounded-xl px-4 py-2.5 font-bold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
              Dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                setState({ status: 'loading' })
                setAttempt((n) => n + 1)
              }}
              className="btn-primary rounded-xl px-5 py-2.5 font-bold"
            >
              Try again
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Wizard({ initialDraft }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(initialDraft)
  const [saveState, setSaveState] = useState({ status: 'idle' }) // idle | saved | error (of the last save)
  const [submitted, setSubmitted] = useState(null) // the listing, once published
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)

  // You can only be on a step if every step before it is complete.
  const firstIncomplete = STEPS.findIndex((s) => !s.done(draft))
  const maxStep = firstIncomplete === -1 ? LAST : firstIncomplete
  const requested = params.has('step') ? Number(params.get('step')) - 1 : (draft.step ?? 0)
  const step = Math.min(Math.max(0, Number.isFinite(requested) ? requested : 0), maxStep)
  const current = STEPS[step]
  const stepDone = current.done(draft)

  const update = (patch) => setDraft((d) => ({ ...d, ...patch }))

  // Autosave to the server (debounced). Saves run one after another so an older
  // save can never land after a newer one.
  const [savedJson, setSavedJson] = useState(() => JSON.stringify({ ...initialDraft, step: initialDraft.step ?? 0 }))
  const payload = { ...draft, step }
  const payloadJson = JSON.stringify(payload)
  const dirty = !submitted && payloadJson !== savedJson
  const saveChain = useRef(Promise.resolve())
  const persist = (data) => {
    const json = JSON.stringify(data)
    saveChain.current = saveChain.current
      .then(() => saveDraft(data))
      .then(() => {
        setSavedJson(json)
        setSaveState({ status: 'saved' })
        return true
      })
      .catch((err) => {
        setSaveState({ status: 'error', message: err.message })
        return false
      })
    return saveChain.current
  }
  useEffect(() => {
    if (!dirty) return
    const t = setTimeout(() => persist(JSON.parse(payloadJson)), 800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadJson, dirty])

  // If the page closes with unsaved changes, make one last (small) save.
  const exitSave = useRef(null)
  useEffect(() => {
    exitSave.current = dirty ? payload : null
  })
  useEffect(() => {
    const onHide = () => exitSave.current && saveDraftOnExit(exitSave.current)
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [])

  // When the step changes: back to the top, and note the time so questions that are
  // already answered don't auto-scroll (a layout effect runs before the questions' effects).
  const stepOpenedAt = useRef(0)
  useLayoutEffect(() => {
    stepOpenedAt.current = performance.now()
    window.scrollTo({ top: 0 })
  }, [step])

  // Keep the address in sync with the step actually shown. Without this, opening
  // ?step=4 on an unfinished draft shows step 1 but then jumps ahead on its own
  // the moment step 1 becomes complete.
  const urlStep = params.get('step')
  useEffect(() => {
    if (!submitted && urlStep !== String(step + 1)) setParams({ step: String(step + 1) }, { replace: true })
  }, [urlStep, step, submitted, setParams])

  const goTo = (i) => setParams({ step: String(i + 1) })
  const back = () => (step === 0 ? navigate('/') : goTo(step - 1))

  const saveForLater = async () => {
    setBusy(true)
    const ok = await persist(payload)
    setBusy(false)
    if (ok) navigate('/') // on failure, saveState shows why and the user stays here
  }

  const next = async () => {
    if (!stepDone || busy) return
    if (step < LAST) return goTo(step + 1)
    // Publish. Let any autosave finish first, so it can't re-create the draft afterwards.
    const listing = { ...draft, title: listingTitle(draft), prices: effectivePrices(draft) }
    setBusy(true)
    setSubmitError('')
    try {
      await saveChain.current
      const saved = await submitListing(listing)
      setSubmitted({ ...listing, id: saved.id })
    } catch (err) {
      setSubmitError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const progress = submitted ? 100 : ((step + (stepDone ? 1 : 0.5)) / STEPS.length) * 100

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Left: heading, step checklist and illustration (desktop) */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-50 via-brand-100/70 to-accent-100 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-10 xl:p-12">
        <div className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-brand-200/50 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 -bottom-20 size-72 rounded-full bg-accent-200/60 blur-3xl" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative mt-10">
          <p className="text-sm font-bold tracking-[0.14em] text-brand-600 uppercase">Rent out my space</p>
          <h1 className="mt-3 max-w-md text-4xl leading-tight font-extrabold tracking-tight xl:text-[2.75rem]">
            {submitted ? 'You’re all set' : current.heading[0]} <span className="text-brand-600">{submitted ? 'to go' : current.heading[1]}</span>
          </h1>
        </div>
        <ol className="relative mt-8 space-y-1">
          {STEPS.map((s, i) => {
            const complete = submitted || s.done(draft)
            const active = !submitted && i === step
            const reachable = !submitted && i <= maxStep
            return (
              <li key={s.title}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => goTo(i)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left text-sm font-semibold transition ${
                    active ? 'bg-white/80 text-brand-800 shadow-sm' : reachable ? 'text-mist-700 hover:bg-white/50' : 'text-mist-400'
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                      complete
                        ? 'bg-brand-600 text-white'
                        : active
                          ? 'bg-white text-brand-700 ring-2 ring-brand-500'
                          : 'bg-white/70 text-mist-500 ring-1 ring-mist-200'
                    }`}
                  >
                    {complete ? <Icon name="check" className="size-3.5" /> : i + 1}
                  </span>
                  {s.title}
                </button>
              </li>
            )
          })}
        </ol>
        <ParkingIllustration className="relative mt-auto max-h-[34vh] w-full max-w-sm self-center drop-shadow-xl" />
      </aside>

      {/* Right: the form */}
      <section className="flex min-h-dvh min-w-0 flex-col bg-white/85 backdrop-blur-xl">
        <header className="sticky top-0 z-[1000] border-b border-brand-100 bg-white/90 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/"
                aria-label="Close and go to dashboard"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-mist-600 hover:bg-brand-50 hover:text-brand-700"
              >
                <Icon name="close" className="size-5" />
              </Link>
              <p className="truncate text-sm font-bold">
                {submitted ? (
                  'Your space is live'
                ) : (
                  <>
                    <span className="text-brand-600">
                      Step {step + 1} of {STEPS.length}
                    </span>
                    <span className="text-mist-400"> · </span>
                    {current.title}
                  </>
                )}
              </p>
            </div>
            {!submitted && (
              <div className="flex shrink-0 items-center gap-2">
                <SaveStatus state={saveState} dirty={dirty} />
                <button
                  type="button"
                  onClick={saveForLater}
                  disabled={busy}
                  className="rounded-xl px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                >
                  Save for later
                </button>
              </div>
            )}
          </div>
          <div className="h-1 bg-brand-50">
            <div className="h-full rounded-r-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        </header>

        <main className="flex-1 px-4 py-8 sm:px-8 lg:py-14">
          <div className="mx-auto max-w-xl">
            {submitted ? (
              <Submitted
                listing={submitted}
                onAnother={() => {
                  setDraft({ count: 1 })
                  setSubmitted(null)
                  setParams({})
                }}
              />
            ) : (
              <>
                {/* Phone/tablet: compact heading card */}
                <div className="mb-8 flex items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-50 via-brand-100/70 to-accent-100 p-4 ring-1 ring-brand-100 lg:hidden">
                  <ParkingIllustration className="h-24 w-28 shrink-0" />
                  <h1 className="text-xl leading-tight font-extrabold tracking-tight sm:text-2xl">
                    {current.heading[0]} <span className="text-brand-600">{current.heading[1]}</span>
                  </h1>
                </div>

                <StepOpenedAt.Provider value={stepOpenedAt}>
                  <current.Component key={step} draft={draft} update={update} goTo={goTo} />
                </StepOpenedAt.Provider>

                {saveState.status === 'error' && dirty && (
                  <div className="mt-8">
                    <Note tone="warn" icon="alert">
                      Your latest changes aren’t saved yet: {saveState.message}
                    </Note>
                  </div>
                )}
                {submitError && (
                  <div className="mt-8">
                    <Note tone="warn" icon="alert">
                      {submitError}
                    </Note>
                  </div>
                )}
              </>
            )}
          </div>
        </main>

        {!submitted && (
          <footer className="sticky bottom-0 z-[1000] border-t border-brand-100 bg-white/90 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
              <button type="button" onClick={back} className="rounded-xl px-4 py-3 text-sm font-bold text-brand-700 hover:bg-brand-50">
                Go back
              </button>
              <button
                type="button"
                onClick={next}
                disabled={!stepDone || busy}
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 font-bold disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
              >
                {step === LAST ? (
                  <>
                    {busy ? 'Publishing…' : 'Publish listing'} <Icon name="send" className="size-4" />
                  </>
                ) : (
                  <>
                    Continue <Icon name="arrow" className="size-4" />
                  </>
                )}
              </button>
            </div>
          </footer>
        )}
      </section>
    </div>
  )
}

function SaveStatus({ state, dirty }) {
  if (state.status === 'error' && dirty) return <span className="text-xs font-semibold text-red-600">Not saved</span>
  if (dirty) return <span className="hidden text-xs text-mist-500 sm:inline">Saving…</span>
  if (state.status === 'saved')
    return (
      <span className="hidden items-center gap-1 text-xs text-mist-500 sm:flex">
        <Icon name="check" className="size-3.5 text-brand-600" /> Saved
      </span>
    )
  return null
}

const NEXT_BTN = 'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-bold transition'
const NEXT_SECONDARY = 'bg-white text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 hover:ring-brand-300'

function Submitted({ listing, onAnother }) {
  // A later go-live date keeps it off the map until then.
  const later = listing.goLive === 'date' && listing.goLiveDate > todayIso()
  const fromDate = later ? new Date(listing.goLiveDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : null
  const mapUrl = listing.coords
    ? `/search?${new URLSearchParams({ lat: listing.coords.lat, lng: listing.coords.lng, q: [listing.location?.area, listing.location?.district].filter(Boolean).join(', ') || listing.pincode })}`
    : '/search'
  return (
    <div className="animate-[fadeUp_.35s_ease-out] text-center sm:text-left">
      <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-600/30 sm:mx-0">
        <Icon name="check" className="size-8" />
      </span>
      <h2 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">{later ? 'Your space is published' : 'Your space is live!'}</h2>
      <p className="font-body mt-2 text-mist-600">
        {later
          ? `It will appear on the map and be ready to book from ${fromDate}.`
          : 'Drivers can now see it on the map and book it straight away. We’ll let you know when someone books.'}
      </p>

      <div className="card mt-6 flex items-center gap-4 p-4 text-left">
        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-100 to-brand-200 text-brand-700">
          {listing.photos?.[0] ? <img src={listing.photos[0]} alt="" className="h-full w-full object-cover" /> : <Icon name="parking" className="size-7" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{titleParts(listing.title).place}</p>
          <p className="font-body truncate text-sm text-mist-600">{titleParts(listing.title).type}</p>
          <p className="font-body text-sm text-mist-500">
            {listing.count} space{listing.count > 1 ? 's' : ''} · {listing.pincode}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${later ? 'bg-accent-100 text-accent-800' : 'bg-brand-600 text-white'}`}>
          {later ? `Live from ${fromDate}` : 'Live'}
        </span>
      </div>

      {/* What next: one main action, two smaller ones of equal size below it */}
      <div className="mt-10 border-t border-brand-100 pt-8">
        <p className="mb-4 text-xs font-bold tracking-wider text-mist-500 uppercase">What next?</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {!later && (
            <Link to={mapUrl} className={`${NEXT_BTN} btn-primary shadow-lg shadow-brand-600/25 sm:col-span-2`}>
              <Icon name="map" className="size-5" /> See it on the map
            </Link>
          )}
          <Link to="/" className={later ? `${NEXT_BTN} btn-primary shadow-lg shadow-brand-600/25` : `${NEXT_BTN} ${NEXT_SECONDARY}`}>
            <Icon name="home" className="size-5" /> Back to dashboard
          </Link>
          <button type="button" onClick={onAnother} className={`${NEXT_BTN} ${NEXT_SECONDARY}`}>
            <Icon name="plus" className="size-5" /> List another space
          </button>
        </div>
      </div>
    </div>
  )
}
