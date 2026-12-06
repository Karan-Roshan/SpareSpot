import { useEffect, useId, useRef, useState } from 'react'
import { suggestPlaces } from '../lib/places.js'
import Icon from './Icon.jsx'

/** Bolds the part of `text` that matches what the user typed. */
function Highlight({ text, query }) {
  const q = query.trim()
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-extrabold text-brand-700">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

/**
 * "Park at" input with Indian address and pincode suggestions.
 * Typing updates `value` through onChange; picking a suggestion fills the box and calls onSelect.
 */
export default function PlaceSearch({ value, onChange, onSelect, error, inputRef, label = 'Park at', required = true, placeholder = 'Enter an area, landmark or pincode' }) {
  const listId = useId()
  const wrapRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [state, setState] = useState({ status: 'idle', items: [], hint: null, query: '' })

  // Fetch suggestions 300 ms after the user stops typing; newer keystrokes cancel older requests.
  useEffect(() => {
    const q = value.trim()
    if (!open || q.length < 1 || q === state.picked) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, status: 'loading' }))
      suggestPlaces(q, ctrl.signal)
        .then(({ items, hint }) => {
          setState({ status: 'ready', items, hint, query: q })
          setActive(-1)
        })
        .catch(() => !ctrl.signal.aborted && setState({ status: 'error', items: [], hint: null, query: q }))
    }, 300)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [value, open, state.picked])

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const pick = (item) => {
    onChange(item.value)
    onSelect?.(item)
    setState((s) => ({ ...s, picked: item.value.trim() }))
    setOpen(false)
  }

  const onKeyDown = (e) => {
    const { items } = state
    if (!open || !items.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % items.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1))
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      pick(items[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const q = value.trim()
  const showPanel = open && q.length > 0 && (state.status === 'loading' || state.items.length > 0 || state.hint || state.status === 'error' || (state.status === 'ready' && q.length >= 3))

  return (
    <div ref={wrapRef} className="relative">
      <label
        className={`field flex items-center gap-3 px-4 py-2.5 ${
          error ? 'bg-red-50/60 shadow-[inset_0_0_0_2px_var(--color-red-400)]!' : showPanel ? 'shadow-[inset_0_0_0_2px_var(--color-brand-400)]!' : ''
        }`}
      >
        <Icon name="pin" className={`size-5 shrink-0 ${error ? 'text-red-400' : 'text-brand-500'}`} />
        <span className="min-w-0 flex-1">
          <span className={`block text-xs font-semibold ${error ? 'text-red-600' : 'text-brand-600'}`}>
            {label} {required && <span aria-hidden="true">*</span>}
          </span>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => {
              onChange(e.target.value)
              onSelect?.(null)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            role="combobox"
            aria-expanded={!!showPanel}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            required
            aria-required="true"
            aria-invalid={!!error}
            aria-describedby={error ? 'place-error' : undefined}
            placeholder={placeholder}
            className="w-full bg-transparent font-semibold text-ink outline-none placeholder:text-mist-400"
          />
        </span>
        {state.status === 'loading' && open ? (
          <Icon name="spinner" className="size-5 shrink-0 animate-spin text-brand-500" />
        ) : value ? (
          <button
            type="button"
            aria-label="Clear"
            onClick={() => {
              onChange('')
              onSelect?.(null)
              inputRef?.current?.focus()
            }}
            className="grid size-7 shrink-0 place-items-center rounded-full text-mist-400 hover:bg-mist-100 hover:text-mist-700"
          >
            <Icon name="close" className="size-4" />
          </button>
        ) : (
          <Icon name="search" className="size-5 shrink-0 text-mist-400" />
        )}
      </label>

      {error && (
        <p id="place-error" role="alert" className="font-body mt-1.5 flex items-center gap-1.5 text-sm text-red-600">
          <Icon name="alert" className="size-4 shrink-0" /> {error}
        </p>
      )}

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 shadow-brand-900/20 ring-brand-100">
          {state.items.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Suggestions" className="max-h-80 overflow-y-auto py-2">
              {state.items.map((s, i) => (
                <li
                  key={s.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(s)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 ${i === active ? 'bg-brand-50' : ''}`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${s.kind === 'pincode' ? 'bg-accent-100 text-accent-700' : 'bg-brand-100 text-brand-700'}`}>
                    <Icon name={s.kind === 'pincode' ? 'mail' : 'pin'} className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      <Highlight text={s.title} query={state.query} />
                    </span>
                    {s.subtitle && <span className="font-body block truncate text-xs text-mist-500">{s.subtitle}</span>}
                  </span>
                  {s.pincode && (
                    <span className="shrink-0 rounded-lg bg-mist-100 px-2 py-1 font-mono text-xs font-bold text-mist-700">{s.pincode}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p id={listId} className="font-body flex items-center gap-2 px-4 py-3.5 text-sm text-mist-500">
              {state.status === 'loading' ? (
                <>
                  <Icon name="spinner" className="size-4 animate-spin text-brand-500" /> Looking up places…
                </>
              ) : state.status === 'error' ? (
                <>
                  <Icon name="alert" className="size-4 text-amber-500" /> Suggestions are unavailable right now. You can still type your address.
                </>
              ) : (
                <>
                  <Icon name="info" className="size-4 text-brand-500" /> {state.hint ?? 'No matches yet. Try an area name, landmark or pincode.'}
                </>
              )}
            </p>
          )}
          <p className="border-t border-mist-100 bg-mist-50/60 px-4 py-2 text-[11px] text-mist-400">Address data © OpenStreetMap contributors, India Post</p>
        </div>
      )}
    </div>
  )
}
