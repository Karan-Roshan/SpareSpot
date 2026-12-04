import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'

/*
 * Branded date (and optional time) picker that replaces the browser's own popup.
 * Values stay in the same string formats as <input type="datetime-local"> / type="date":
 *   "YYYY-MM-DDTHH:mm" with time, "YYYY-MM-DD" without.
 */

const pad = (n) => String(n).padStart(2, '0')
const toDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toValue = (d, withTime) => (withTime ? `${toDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` : toDay(d))
const parse = (v) => {
  if (!v) return null
  const [date, time = '00:00'] = v.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, mi)
}
const sameDay = (a, b) => a && b && toDay(a) === toDay(b)
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const SLOTS = Array.from({ length: 48 }, (_, i) => [Math.floor(i / 2), (i % 2) * 30])

const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
const dayLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeLabel = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
const slotText = (h, m) => timeLabel.format(new Date(2000, 0, 1, h, m)).toUpperCase()

/** Days to show for a month, Monday first, padded with nulls. */
function monthGrid(view) {
  const first = new Date(view.getFullYear(), view.getMonth(), 1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= days; d++) cells.push(new Date(view.getFullYear(), view.getMonth(), d))
  return cells
}

export default function DateTimePicker({ label, value, onChange, min, rangeStart, withTime = true, align = 'left' }) {
  const selected = parse(value)
  const minDate = parse(min)
  const range = parse(rangeStart)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => startOfDay(selected ?? new Date()))
  const [today] = useState(() => startOfDay(new Date()))
  const ref = useRef(null)
  const timesRef = useRef(null)

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Bring the chosen time into view inside the list (without scrolling the page).
  useLayoutEffect(() => {
    const list = timesRef.current
    const active = list?.querySelector('[aria-pressed="true"]')
    if (open && list && active) list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2
  }, [open, value])

  const toggle = () => {
    if (!open && selected) setView(startOfDay(selected))
    setOpen((o) => !o)
  }

  const minDay = minDate ? startOfDay(minDate) : today
  const isDayDisabled = (d) => d < minDay
  const isSlotDisabled = (h, m) => {
    if (!selected || !minDate) return false
    const t = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), h, m)
    return t < minDate
  }

  const pickDay = (d) => {
    const next = new Date(d)
    if (withTime) {
      next.setHours(selected?.getHours() ?? 9, selected?.getMinutes() ?? 0)
      // Keep the time valid for the new day: move to the first open slot.
      if (minDate && next < minDate) {
        const slot = SLOTS.find(([h, m]) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m) >= minDate)
        if (slot) next.setHours(slot[0], slot[1])
      }
      onChange(toValue(next, true))
    } else {
      onChange(toValue(next, false))
      setOpen(false)
    }
  }

  const pickTime = (h, m) => {
    const base = selected ?? today
    onChange(toValue(new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m), true))
  }

  const prevDisabled = new Date(view.getFullYear(), view.getMonth(), 0) < minDay
  const shift = (n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1))

  const display = selected
    ? withTime
      ? `${dayLabel.format(selected)} · ${slotText(selected.getHours(), selected.getMinutes())}`
      : longDay.format(selected)
    : 'Select a date'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`field flex w-full items-center gap-3 px-4 py-2.5 text-left ${open ? 'shadow-[inset_0_0_0_2px_var(--color-brand-400)]!' : ''}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-brand-600">{label}</span>
          <span className="block truncate font-semibold text-ink">{display}</span>
        </span>
        <Icon name="calendar" className="size-5 shrink-0 text-brand-500" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Choose ${label.toLowerCase()} ${withTime ? 'date and time' : 'date'}`}
          className={`absolute top-full z-50 mt-2 ${withTime ? 'w-[min(calc(100vw-2rem),30rem)]' : 'w-[min(calc(100vw-2rem),20rem)]'} overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 shadow-brand-900/20 ring-brand-100 ${
            align === 'right' ? 'left-0 sm:right-0 sm:left-auto' : 'left-0'
          }`}
        >
          <div className="flex flex-col sm:flex-row">
            {/* Calendar */}
            <div className="flex-1 p-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => shift(-1)}
                  disabled={prevDisabled}
                  aria-label="Previous month"
                  className="grid size-9 place-items-center rounded-full text-brand-700 hover:bg-brand-50 disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <Icon name="chevronLeft" className="size-5" />
                </button>
                <p className="font-bold text-ink">{monthLabel.format(view)}</p>
                <button
                  type="button"
                  onClick={() => shift(1)}
                  aria-label="Next month"
                  className="grid size-9 place-items-center rounded-full text-brand-700 hover:bg-brand-50"
                >
                  <Icon name="chevronRight" className="size-5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-bold tracking-wide text-mist-400 uppercase">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="py-1">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {monthGrid(view).map((d, i) => {
                  if (!d) return <span key={`b${i}`} />
                  const disabled = isDayDisabled(d)
                  const isSel = sameDay(d, selected)
                  const inRange = range && selected && d > startOfDay(range) && d < startOfDay(selected)
                  const isRangeStart = range && sameDay(d, range) && !isSel
                  return (
                    <span key={d.getDate()} className={`flex justify-center ${inRange ? 'bg-brand-50' : ''}`}>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => pickDay(d)}
                        aria-pressed={isSel}
                        aria-label={longDay.format(d)}
                        className={`relative grid size-9 place-items-center rounded-full text-sm font-semibold transition ${
                          isSel
                            ? 'bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-md shadow-brand-600/30'
                            : isRangeStart
                              ? 'bg-brand-100 text-brand-800'
                              : disabled
                                ? 'cursor-not-allowed text-mist-300 line-through decoration-mist-200'
                                : 'text-ink hover:bg-brand-50 hover:text-brand-700'
                        }`}
                      >
                        {d.getDate()}
                      </button>
                    </span>
                  )
                })}
              </div>

              {range && (
                <p className="mt-3 flex items-center gap-1.5 border-t border-mist-100 pt-3 text-xs text-mist-500">
                  <span className="h-2 w-4 rounded-sm bg-brand-100" /> Your stay
                </p>
              )}
            </div>

            {/* Times */}
            {withTime && (
              <div className="border-t border-mist-100 bg-mist-50/60 sm:w-36 sm:border-t-0 sm:border-l">
                <p className="flex items-center gap-1.5 px-4 pt-4 text-xs font-bold tracking-wide text-mist-500 uppercase">
                  <Icon name="clock" className="size-4 text-brand-500" /> Time
                </p>
                <div ref={timesRef} className="relative flex gap-2 overflow-x-auto p-3 sm:max-h-72 sm:flex-col sm:overflow-x-visible sm:overflow-y-auto">
                  {SLOTS.map(([h, m]) => {
                    const disabled = isSlotDisabled(h, m)
                    const active = selected && selected.getHours() === h && selected.getMinutes() === m
                    return (
                      <button
                        key={`${h}:${m}`}
                        type="button"
                        disabled={disabled}
                        aria-pressed={!!active}
                        onClick={() => pickTime(h, m)}
                        className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold whitespace-nowrap transition ${
                          active
                            ? 'bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-md shadow-brand-600/30'
                            : disabled
                              ? 'hidden'
                              : 'bg-white text-ink ring-1 ring-mist-200 hover:text-brand-700 hover:ring-brand-300'
                        }`}
                      >
                        {slotText(h, m)}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {withTime && (
            <div className="flex items-center justify-between gap-3 border-t border-mist-100 px-4 py-3">
              <p className="truncate text-sm text-mist-600">
                <span className="font-bold text-ink">{display}</span>
              </p>
              <button type="button" onClick={() => setOpen(false)} className="btn-primary shrink-0 rounded-xl px-5 py-2 text-sm font-bold">
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
