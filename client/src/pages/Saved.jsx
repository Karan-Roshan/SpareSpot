import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import RatingPill from '../components/RatingPill.jsx'
import SaveButton from '../components/SaveButton.jsx'
import SpaceImage from '../components/SpaceImage.jsx'
import { loadSaved, useSaved } from '../lib/saved.js'
import { spotRates } from '../lib/spotsApi.js'
import { titleParts } from '../lib/spaceTitle.js'

/** The spaces the user saved with the save icon, newest first. */
export default function Saved() {
  const { spots, status, message } = useSaved()

  return (
    <section className="space-y-6">
      <PageHeader icon="bookmark" title="Saved" />

      {status !== 'ready' && status !== 'error' && !spots.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-3xl bg-brand-50" />
          ))}
        </div>
      ) : status === 'error' && !spots.length ? (
        <div className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-700 ring-1 ring-red-200">
          Couldn’t load your saved spaces: {message}{' '}
          <button type="button" onClick={() => loadSaved({ force: true })} className="font-bold underline">
            Try again
          </button>
        </div>
      ) : spots.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {spots.map((spot) => (
            <li key={spot.id} className="card group relative overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-xl">
              <Link to={spot.sample && spot.origin ? `/spots/${spot.id}?${new URLSearchParams(spot.origin)}` : `/spots/${spot.id}`} className="block">
                <SpaceImage spot={spot} className="block h-40 w-full bg-brand-50" />
                <div className="p-4">
                  <p className="truncate leading-snug font-bold text-ink">{spot.area || titleParts(spot.title).place}</p>
                  <p className="font-body mt-0.5 truncate text-sm text-mist-500">{titleParts(spot.title).type}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-brand-700">{spotRates(spot)}</p>
                    <RatingPill rating={spot.rating} count={spot.reviewCount} className="shrink-0" />
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-brand-700">
                    See details <Icon name="arrow" className="size-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
              <SaveButton spot={spot} className="absolute top-3 right-3" />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card relative overflow-hidden px-6 py-16 text-center">
          <div className="pointer-events-none absolute -top-20 left-1/2 size-64 -translate-x-1/2 rounded-full bg-rose-200/40 blur-3xl" />
          <span className="relative mx-auto grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-rose-50 to-rose-100 text-rose-500 shadow-inner">
            <Icon name="bookmark" className="size-8" />
          </span>
          <h2 className="relative mt-5 text-lg font-bold">No saved spaces yet</h2>
          <p className="font-body relative mx-auto mt-1 max-w-sm text-sm text-mist-600">
            Tap the save icon on any space in Find parking to save it here, so you can find it again quickly.
          </p>
          <Link to="/search" className="btn-primary relative mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">
            <Icon name="search" className="size-4" /> Find parking
          </Link>
        </div>
      )}
    </section>
  )
}
