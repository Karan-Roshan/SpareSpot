import { useContext, useEffect, useRef } from 'react'
import Icon from '../Icon.jsx'
import { StepOpenedAt } from './stepContext.js'

export function Question({ n, title, subtitle, info, className = '', children }) {
  const ref = useRef(null)
  const openedAt = useContext(StepOpenedAt)
  useEffect(() => {
    if (openedAt.current && performance.now() - openedAt.current > 300) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section ref={ref} className={`scroll-mt-24 scroll-mb-28 animate-[fadeUp_.35s_ease-out] ${className}`}>
      <div className="flex items-start gap-3">
        {n != null && <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-brand-100 text-sm font-extrabold text-brand-700">{n}</span>}
        <div>
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {title}
            {info}
          </h2>
          {subtitle && <p className="font-body mt-1 text-sm text-mist-500">{subtitle}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

/**
 * Shows a step's questions in order: each one appears once every question before it has a valid answer.
 * Answered questions stay open, so the host can change any answer in place.
 * questions: [{ id, title, subtitle?, info? (e.g. an ⓘ button after the title), show? (default true), valid, body }]
 */
export function QuestionFlow({ questions }) {
  const list = questions.filter((q) => q.show !== false)
  const out = []
  for (let i = 0; i < list.length; i++) {
    const q = list[i]
    out.push(
      <Question key={q.id} n={i + 1} title={q.title} subtitle={q.subtitle} info={q.info}>
        {q.body}
      </Question>,
    )
    if (!q.valid) break // later questions wait for this one
  }
  return <div className="space-y-12">{out}</div>
}

/** Single-choice cards. options: [{ id, label, hint?, icon?, badge? }] */
export function ChoiceCards({ options, value, onChange, label, columns = 1, trailing }) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-3 ${columns === 2 ? 'sm:grid-cols-2' : ''}`}>
      {options.map((o) => {
        const selected = value === o.id
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.id)}
            className={`relative flex items-center gap-3 rounded-2xl p-4 text-left ring-1 transition ${
              selected ? 'bg-brand-50 shadow-md ring-2 shadow-brand-700/10 ring-brand-500' : 'bg-white ring-mist-200 hover:bg-brand-50/50 hover:ring-brand-300'
            }`}
          >
            {o.icon && (
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-xl transition ${
                  selected ? 'bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-md shadow-brand-600/30' : 'bg-brand-50 text-brand-600'
                }`}
              >
                <Icon name={o.icon} className="size-5.5" />
              </span>
            )}
            <span className="min-w-0 flex-1 pr-6">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold">{o.label}</span>
                {o.badge && <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[11px] font-bold text-accent-800">{o.badge}</span>}
              </span>
              {o.sub && <span className="mt-0.5 block text-xs font-semibold text-brand-700">{o.sub}</span>}
              {o.hint && <span className="mt-0.5 block text-xs text-mist-500">{o.hint}</span>}
            </span>
            {trailing?.(o)}
            <span
              className={`absolute top-1/2 right-4 grid size-5 -translate-y-1/2 place-items-center rounded-full transition ${
                selected ? 'bg-brand-600 text-white' : 'ring-1 ring-mist-300'
              }`}
            >
              {selected && <Icon name="check" className="size-3.5" />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function YesNo({ value, onChange, label, yes = 'Yes', no = 'No' }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-3">
      {[
        [true, yes],
        [false, no],
      ].map(([v, text]) => {
        const selected = value === v
        return (
          <button
            key={text}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(v)}
            className={`rounded-2xl px-4 py-3.5 text-sm font-bold ring-1 transition ${
              selected
                ? 'bg-brand-50 text-brand-800 shadow-md ring-2 shadow-brand-700/10 ring-brand-500'
                : 'bg-white text-mist-700 ring-mist-200 hover:bg-brand-50/50 hover:ring-brand-300'
            }`}
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}

export function Stepper({ value, onChange, min = 1, max = 99, label, unit }) {
  const set = (n) => onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)))
  return (
    <div className="flex items-center gap-4">
      <RoundButton icon="minus" label={`Decrease ${label}`} disabled={value <= min} onClick={() => set(value - 1)} />
      <input
        value={value}
        onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, ''), 10))}
        inputMode="numeric"
        aria-label={label}
        className="h-14 w-20 rounded-2xl bg-white text-center text-2xl font-extrabold text-brand-800 ring-1 ring-brand-200 outline-none focus:ring-2 focus:ring-brand-500"
      />
      <RoundButton icon="plus" label={`Increase ${label}`} disabled={value >= max} onClick={() => set(value + 1)} />
      {unit && <span className="text-sm text-mist-500">{unit(value)}</span>}
    </div>
  )
}

function RoundButton({ icon, label, disabled, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-12 place-items-center rounded-full bg-white text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-50 hover:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-35"
    >
      <Icon name={icon} className="size-5" />
    </button>
  )
}

export function Note({ icon = 'info', tone = 'brand', children }) {
  const tones = {
    brand: 'bg-brand-50/80 text-brand-900 ring-brand-100',
    warn: 'bg-red-50 text-red-700 ring-red-200',
    mist: 'bg-mist-100 text-mist-700 ring-mist-200',
  }
  return (
    <p className={`flex items-start gap-2.5 rounded-xl p-3 text-sm ring-1 ${tones[tone]}`}>
      <Icon name={icon} className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

/** Accessible modal dialog using the native <dialog> element (Esc and backdrop click close it). */
export function Modal({ open, title, onClose, children, footer }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(100%-2rem,32rem)] rounded-3xl bg-white p-0 text-ink shadow-2xl shadow-brand-950/30 backdrop:bg-brand-950/45 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-brand-100 px-6 py-4">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 place-items-center rounded-xl text-mist-500 hover:bg-brand-50 hover:text-brand-700"
          >
            <Icon name="close" className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="border-t border-brand-100 px-6 py-4">{footer}</div>}
      </div>
    </dialog>
  )
}
