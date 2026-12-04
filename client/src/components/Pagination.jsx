import Icon from './Icon.jsx'

/** Page numbers to show: all of them when there are few, otherwise the first, last and those around the current one. */
function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const around = [page - 1, page, page + 1].filter((n) => n > 1 && n < pages)
  const list = [1, ...around, pages]
  // Fill single gaps with the page itself; bigger gaps become "…".
  const out = []
  list.forEach((n, i) => {
    const prev = list[i - 1]
    if (prev && n - prev === 2) out.push(prev + 1)
    else if (prev && n - prev > 2) out.push(`gap-${n}`)
    out.push(n)
  })
  return out
}

/** Previous / 1 2 3 … / Next, for a list shown one page at a time. Renders nothing when everything fits on one page. */
export default function Pagination({ page, pages, onChange, className = '' }) {
  if (pages <= 1) return null
  const arrow = 'grid size-9 place-items-center rounded-xl text-mist-600 ring-1 ring-brand-100 transition hover:text-brand-700 hover:ring-brand-300 disabled:pointer-events-none disabled:opacity-40'
  return (
    <nav aria-label="Pages" className={`flex items-center justify-center gap-1.5 ${className}`}>
      <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Previous page" className={arrow}>
        <Icon name="chevronLeft" className="size-4" />
      </button>
      {pageList(page, pages).map((n) =>
        typeof n === 'string' ? (
          <span key={n} className="w-6 text-center text-sm font-bold text-mist-400">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`Page ${n}`}
            aria-current={n === page ? 'page' : undefined}
            className={`grid size-9 place-items-center rounded-xl text-sm font-bold transition ${
              n === page ? 'bg-brand-600 text-white shadow-sm shadow-brand-700/30' : 'text-mist-600 ring-1 ring-brand-100 hover:text-brand-700 hover:ring-brand-300'
            }`}
          >
            {n}
          </button>
        ),
      )}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page === pages} aria-label="Next page" className={arrow}>
        <Icon name="chevronRight" className="size-4" />
      </button>
    </nav>
  )
}
