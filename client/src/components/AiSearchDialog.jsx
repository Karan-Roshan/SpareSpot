import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { parseSearch } from '../lib/aiApi.js'
import { useSpeechInput } from '../lib/voice.js'
import Icon from './Icon.jsx'

/*
 * AI feature 1 (natural-language search), opened by "Search with AI" beside Park at on Home.
 * The driver describes what they need in their own words (typed or spoken); the server asks the AI to turn it
 * into a place, times and filters (server/src/services/aiSearch.js), and `onResult` opens the results.
 */

const EXAMPLES = ['Covered parking near Saket tomorrow 6 to 9pm under ₹80', 'Monthly bike parking in Dwarka from 1 January', 'Parking with EV charging near Cyber Hub tonight']

export default function AiSearchDialog({ open, onClose, onResult }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const boxRef = useRef(null)
  const ctrl = useRef(null)
  const voice = useSpeechInput({ onFinal: (heard) => setText((t) => (t.trim() ? `${t.trim()} ${heard}` : heard)) })

  // While open: focus the box, Esc closes, the page behind doesn't scroll.
  useEffect(() => {
    if (!open) return
    boxRef.current?.focus()
    // Esc closes (handled on the dialog itself, below). The page behind doesn't scroll.
    const body = document.body
    const overflow = body.style.overflow
    body.style.overflow = 'hidden'
    return () => {
      body.style.overflow = overflow
    }
  }, [open])
  useEffect(() => () => ctrl.current?.abort(), [])

  function close() {
    ctrl.current?.abort()
    voice.stop()
    setBusy(false)
    setError('')
    onClose()
  }

  const submit = async (e) => {
    // The dialog opens from inside the Home search form: keep its submit from also submitting that form.
    e?.preventDefault()
    e?.stopPropagation()
    if (busy) return
    const q = text.trim()
    if (q.length < 3) {
      setError('Describe the parking you need: where, when, and anything important to you.')
      boxRef.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    ctrl.current = new AbortController()
    try {
      const result = await parseSearch(q, ctrl.current.signal)
      setBusy(false)
      onResult(result)
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message)
      setBusy(false)
    }
  }

  if (!open) return null
  // Rendered at the end of <body> (a portal), so it sits above everything and isn't a form inside a form.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Close" onClick={close} className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm" tabIndex={-1} />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-search-title"
        onSubmit={submit}
        onKeyDown={(e) => e.key === 'Escape' && close()}
        noValidate
        className="relative w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl ring-1 shadow-brand-900/30 ring-brand-100 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 text-white">
            <Icon name="sparkles" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ai-search-title" className="text-lg font-extrabold text-ink">
              Search with AI
            </h2>
            <p className="font-body text-sm text-mist-600">Describe the parking you need in your own words: where, when, budget, and anything important.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-mist-500 hover:bg-mist-100">
            <Icon name="close" className="size-5" />
          </button>
        </div>

        <div className={`field mt-4 ${voice.listening ? '!shadow-[inset_0_0_0_1.5px_var(--color-red-400)]' : ''}`}>
          <textarea
            ref={boxRef}
            rows={3}
            value={voice.listening ? `${text}${text && voice.interim ? ' ' : ''}${voice.interim}` : text}
            onChange={(e) => {
              setText(e.target.value)
              if (error) setError('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) submit(e) // Enter searches; Shift+Enter adds a new line
            }}
            readOnly={voice.listening || busy}
            maxLength={300}
            aria-label="Describe the parking you need"
            placeholder={voice.listening ? 'Listening… speak now' : 'e.g. covered parking near Saket tomorrow 6 to 9pm under ₹80'}
            className="w-full resize-none bg-transparent px-3.5 py-3 font-semibold text-ink outline-none placeholder:font-normal placeholder:text-mist-400"
          />
        </div>

        {(error || voice.error) && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-600">
            {error || voice.error}
          </p>
        )}

        <p className="mt-4 text-xs font-semibold text-mist-500">Try:</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={busy}
              onClick={() => {
                setText(ex)
                setError('')
                boxRef.current?.focus()
              }}
              className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2">
          {voice.supported && (
            <button
              type="button"
              onClick={voice.listening ? voice.stop : voice.start}
              disabled={busy}
              aria-pressed={voice.listening}
              aria-label={voice.listening ? 'Stop listening' : 'Speak instead of typing'}
              title={voice.listening ? 'Stop listening' : 'Speak instead of typing'}
              className={`relative grid size-12 shrink-0 place-items-center rounded-xl transition disabled:opacity-50 ${
                voice.listening ? 'bg-red-500 text-white' : 'bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100'
              }`}
            >
              {voice.listening && <span className="absolute inset-0 animate-ping rounded-xl bg-red-400/60" />}
              <Icon name={voice.listening ? 'stop' : 'mic'} className="relative size-5" />
            </button>
          )}
          <button type="submit" disabled={busy || voice.listening} className="btn-primary flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-5 font-bold disabled:opacity-70">
            <Icon name={busy ? 'spinner' : 'search'} className={`size-5 ${busy ? 'animate-spin' : ''}`} />
            {busy ? 'Finding the best match…' : 'Show parking spaces'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
