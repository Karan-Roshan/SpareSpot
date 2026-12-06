import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { askSupport } from '../lib/aiApi.js'
import { canSpeak, speak, stopSpeaking, useSpeechInput } from '../lib/voice.js'
import Icon from './Icon.jsx'

/*
 * AI feature 4: the support assistant, a chat button in the corner of every signed-in page.
 * The server (server/src/services/aiSupport.js) answers from this driver's own bookings:
 * gate codes, cancellation and refunds, booking times. The chat is kept for this browser tab only.
 * Voice: tap the mic to speak a question (it is sent when you stop talking); replies to spoken questions are
 * read aloud, and the speaker button in the header reads every reply aloud. Uses the browser's Web Speech API.
 */

const GREETING = 'Hi! I’m the SpareSpot Assistant. Ask me about your bookings, gate codes, cancellations or refunds. You can type, or tap the mic and just speak.'
const SUGGESTIONS = ['Where’s my gate code?', 'Can I cancel my booking?', 'How do refunds work?', 'When does my next booking start?']
const LINK_LABELS = {
  '/bookings': 'Open My bookings',
  '/search': 'Find parking',
  '/saved': 'Open Saved',
  '/profile': 'Open Profile',
  '/rent-out': 'Rent out your space',
  '/analytics': 'Open Bookings & Spaces',
}

const VOICE_KEY = 'sparespot.support.readAloud'
const storageKey = (userId) => `sparespot.support.${userId ?? 'me'}`
const load = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? []
  } catch {
    return []
  }
}

export default function SupportChat({ userId }) {
  const key = storageKey(userId)
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(() => load(key)) // { role: 'user' | 'assistant', content, link? }
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const ctrl = useRef(null)
  // Read every reply aloud (header speaker button), remembered in this browser.
  const [readAloud, setReadAloud] = useState(() => localStorage.getItem(VOICE_KEY) === '1')
  const [speakingAt, setSpeakingAt] = useState(null) // index of the message being read aloud
  const voice = useSpeechInput({ onFinal: (heard) => send(heard, { spoken: true }) })

  const sayMessage = (content, index) => {
    if (speakingAt === index) {
      stopSpeaking()
      setSpeakingAt(null)
      return
    }
    setSpeakingAt(index)
    speak(content, { onEnd: () => setSpeakingAt((i) => (i === index ? null : i)) })
  }
  const toggleReadAloud = () => {
    const next = !readAloud
    setReadAloud(next)
    localStorage.setItem(VOICE_KEY, next ? '1' : '0')
    if (!next) {
      stopSpeaking()
      setSpeakingAt(null)
    }
  }
  // Closing the chat stops any speech.
  useEffect(() => {
    if (!open) {
      stopSpeaking()
      voice.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(messages.slice(-40)))
    } catch {
      /* storage full or blocked: the chat still works */
    }
  }, [key, messages])
  useEffect(() => () => ctrl.current?.abort(), [])
  // Keep the newest message in view, and focus the box when the chat opens.
  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [open, messages, busy])
  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const send = async (question, { spoken = false } = {}) => {
    const q = question.trim()
    if (!q || busy) return
    const next = [...messages, { role: 'user', content: q.slice(0, 1000) }]
    setMessages(next)
    setText('')
    setError('')
    setBusy(true)
    ctrl.current = new AbortController()
    try {
      const { reply, link } = await askSupport(
        next.map(({ role, content }) => ({ role, content })),
        ctrl.current.signal,
      )
      setMessages([...next, { role: 'assistant', content: reply, link }])
      // Spoken questions get a spoken answer; with "read aloud" on, every answer is spoken.
      if ((spoken || readAloud) && canSpeak) {
        const at = next.length // the reply's place in the list
        setSpeakingAt(at)
        speak(reply, { onEnd: () => setSpeakingAt((i) => (i === at ? null : i)) })
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const clear = () => {
    ctrl.current?.abort()
    stopSpeaking()
    setSpeakingAt(null)
    setMessages([])
    setError('')
    setBusy(false)
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {open && (
        <section
          role="dialog"
          aria-label="SpareSpot Assistant"
          className="flex h-[min(34rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 shadow-brand-900/20 ring-brand-100"
        >
          <header className="flex items-center gap-3 bg-gradient-to-br from-brand-700 to-brand-900 px-4 py-3 text-white">
            <span className="grid size-9 place-items-center rounded-full bg-white/15">
              <Icon name="chat" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">SpareSpot Assistant</p>
              <p className="font-body text-xs text-brand-100">AI help with your bookings · type or speak</p>
            </div>
            {canSpeak && (
              <button
                type="button"
                onClick={toggleReadAloud}
                aria-pressed={readAloud}
                title={readAloud ? 'Reading replies aloud (tap to turn off)' : 'Read replies aloud'}
                aria-label={readAloud ? 'Stop reading replies aloud' : 'Read replies aloud'}
                className={`grid size-8 place-items-center rounded-full ${readAloud ? 'bg-white/25' : 'hover:bg-white/15'}`}
              >
                <Icon name={readAloud ? 'speaker' : 'mute'} className="size-4" />
              </button>
            )}
            {messages.length > 0 && (
              <button type="button" onClick={clear} title="Start a new chat" aria-label="Start a new chat" className="grid size-8 place-items-center rounded-full hover:bg-white/15">
                <Icon name="trash" className="size-4" />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="grid size-8 place-items-center rounded-full hover:bg-white/15">
              <Icon name="close" className="size-5" />
            </button>
          </header>

          <div ref={listRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-mist-50/60 p-4">
            <Bubble role="assistant">{GREETING}</Bubble>
            {messages.map((m, i) => (
              <Bubble
                key={i}
                role={m.role}
                link={m.link}
                speaking={speakingAt === i}
                onListen={m.role === 'assistant' && canSpeak ? () => sayMessage(m.content, i) : null}
              >
                {m.content}
              </Bubble>
            ))}
            {busy && (
              <p className="flex items-center gap-2 text-sm text-mist-500">
                <Icon name="spinner" className="size-4 animate-spin text-brand-500" /> Checking your bookings…
              </p>
            )}
            {voice.error && (
              <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
                {voice.error}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 ring-1 ring-red-200">
                {error}
              </p>
            )}
            {!messages.length && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(text)
            }}
            className="flex items-center gap-2 border-t border-mist-100 p-3"
          >
            <input
              ref={inputRef}
              value={voice.listening ? voice.interim : text}
              onChange={(e) => setText(e.target.value)}
              readOnly={voice.listening}
              maxLength={1000}
              placeholder={voice.listening ? 'Listening… speak now' : 'Ask about your bookings…'}
              aria-label="Your question"
              className={`field min-w-0 flex-1 px-3.5 py-2.5 text-sm outline-none ${voice.listening ? '!shadow-[inset_0_0_0_1.5px_var(--color-red-400)]' : ''}`}
            />
            {voice.supported && (
              <button
                type="button"
                onClick={voice.listening ? voice.stop : voice.start}
                disabled={busy}
                aria-pressed={voice.listening}
                aria-label={voice.listening ? 'Stop listening and send' : 'Speak your question'}
                title={voice.listening ? 'Stop and send' : 'Speak your question'}
                className={`relative grid size-10 shrink-0 place-items-center rounded-xl transition disabled:opacity-50 ${
                  voice.listening ? 'bg-red-500 text-white' : 'bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100'
                }`}
              >
                {voice.listening && <span className="absolute inset-0 animate-ping rounded-xl bg-red-400/60" />}
                <Icon name={voice.listening ? 'stop' : 'mic'} className="relative size-5" />
              </button>
            )}
            <button type="submit" disabled={busy || voice.listening || !text.trim()} aria-label="Send" className="btn-primary grid size-10 shrink-0 place-items-center rounded-xl disabled:opacity-50">
              <Icon name="send" className="size-5" />
            </button>
          </form>
          <p className="font-body bg-white px-4 pb-2 text-[11px] text-mist-400">AI can make mistakes. Your gate code and refunds are always shown in My bookings.</p>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? 'Close the SpareSpot Assistant' : 'Chat with the SpareSpot AI Assistant'}
        title={open ? 'Close' : 'Chat with SpareSpot AI: type or speak'}
        className="btn-primary relative grid size-14 place-items-center rounded-full shadow-xl shadow-brand-900/30 transition hover:scale-105"
      >
        <Icon name={open ? 'close' : 'chat'} className="size-7" />
        {!open && (
          <span className="absolute -top-1 -right-1 flex items-center gap-0.5 rounded-full bg-accent-400 px-1.5 py-0.5 text-[10px] font-extrabold text-brand-950 ring-2 ring-white">
            <Icon name="sparkles" className="size-3" /> AI
          </span>
        )}
      </button>
    </div>
  )
}

function Bubble({ role, link, children, onListen, speaking }) {
  const mine = role === 'user'
  return (
    <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <p
        className={`font-body max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line ${
          mine ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-white text-ink ring-1 ring-brand-100'
        }`}
      >
        {children}
      </p>
      {onListen && (
        <button
          type="button"
          onClick={onListen}
          aria-label={speaking ? 'Stop reading aloud' : 'Read this reply aloud'}
          className={`mt-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${speaking ? 'text-brand-700' : 'text-mist-500 hover:text-brand-700'}`}
        >
          <Icon name={speaking ? 'stop' : 'speaker'} className={`size-3.5 ${speaking ? 'animate-pulse' : ''}`} /> {speaking ? 'Speaking…' : 'Listen'}
        </button>
      )}
      {link && LINK_LABELS[link] && (
        <Link to={link} className="mt-1.5 flex items-center gap-1 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800 hover:bg-brand-200">
          {LINK_LABELS[link]} <Icon name="arrow" className="size-3.5" />
        </Link>
      )}
    </div>
  )
}
