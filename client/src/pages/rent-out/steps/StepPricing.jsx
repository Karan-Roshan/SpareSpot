import { useEffect, useRef, useState } from 'react'
import Icon from '../../../components/Icon.jsx'
import { ChoiceCards, Note, QuestionFlow } from '../../../components/rent-out/ui.jsx'
import { suggestPricing } from '../../../lib/aiApi.js'
import { HOST_COMMISSION_RATE, inr } from '../../../lib/earnings.js'
import { CANCELLATION_POLICIES } from '../../../lib/listingOptions.js'
import { PRICE_LABELS, suggestPrices } from '../../../lib/pricing.js'
import { effectivePrices, priceErrors, priceFieldsFor } from '../../../lib/listingRules.js'

const MODES = [
  { id: 'suggested', label: 'Use suggested prices', badge: 'Recommended', hint: 'Start with prices based on your space type and size. Change them any time.' },
  { id: 'manual', label: 'Set my own prices', hint: 'Choose exactly what drivers pay.' },
]

export default function StepPricing({ draft, update }) {
  const fields = priceFieldsFor(draft.bookingType)
  const suggested = suggestPrices(draft)
  const prices = effectivePrices(draft) ?? suggested
  const errors = draft.pricingMode === 'manual' ? priceErrors(prices, fields) : {}

  const chooseMode = (pricingMode) => update({ pricingMode, prices: pricingMode === 'manual' ? { ...suggested, ...draft.prices } : draft.prices })

  const setPrice = (f, raw) => update({ prices: { ...prices, [f]: raw.replace(/\D/g, '').slice(0, 6) } })

  const mode = MODES.find((m) => m.id === draft.pricingMode)
  const pricesOk = !!draft.pricingMode && !Object.keys(priceErrors(prices, fields)).length
  const policy = CANCELLATION_POLICIES.find((p) => p.id === draft.cancellation)

  return (
    <QuestionFlow
      questions={[
        {
          id: 'pricingMode',
          title: 'What pricing works best for you?',
          valid: !!mode,
          body: <ChoiceCards label="Pricing" options={MODES} value={draft.pricingMode} onChange={chooseMode} />,
        },
        {
          id: 'prices',
          title: draft.pricingMode === 'manual' ? 'Set your prices' : 'Your suggested prices',
          subtitle:
            draft.pricingMode === 'manual'
              ? draft.aiPricing?.applied
                ? 'We’ve filled in the AI’s market prices. Change any of them.'
                : 'We’ve filled in our suggestions. Change any of them.'
              : 'Based on your space type, vehicle size, cover and EV charger.',
          valid: pricesOk,
          body: (
            <div className="space-y-6">
              <AiPricing draft={draft} fields={fields} update={update} />
              {draft.pricingMode === 'manual' ? (
                <div className="space-y-3">
                  {fields.map((f) => (
                    <div key={f}>
                      <label className="flex items-center gap-4 rounded-2xl bg-white p-3 pl-4 ring-1 ring-mist-200">
                        <Icon name={PRICE_LABELS[f].icon} className="size-5 text-brand-600" />
                        <span className="flex-1">
                          <span className="block font-bold">{PRICE_LABELS[f].label}</span>
                          <span className="block text-xs text-mist-500">Suggested {inr(suggested[f])}</span>
                        </span>
                        <span className={`field flex w-36 items-center ${errors[f] ? '!shadow-[inset_0_0_0_1.5px_var(--color-red-500)]' : ''}`}>
                          <span className="pl-3 font-bold text-brand-700">₹</span>
                          <input
                            value={prices[f] ?? ''}
                            onChange={(e) => setPrice(f, e.target.value)}
                            inputMode="numeric"
                            aria-label={`${PRICE_LABELS[f].label} price in rupees`}
                            aria-invalid={!!errors[f]}
                            className="w-full bg-transparent px-2 py-2.5 text-right font-bold outline-none"
                          />
                        </span>
                      </label>
                      {errors[f] && <p className="mt-1.5 text-right text-sm font-medium text-red-600">{errors[f]}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {fields.map((f) => (
                      <div key={f} className="rounded-2xl bg-gradient-to-br from-brand-50 to-white p-4 ring-1 ring-brand-100">
                        <span className="flex items-center gap-2 text-sm text-mist-600">
                          <Icon name={PRICE_LABELS[f].icon} className="size-4 text-brand-600" /> {PRICE_LABELS[f].label}
                        </span>
                        <p className="mt-2 text-2xl font-extrabold text-brand-800">{inr(suggested[f])}</p>
                        <p className="font-body text-xs text-mist-500">{PRICE_LABELS[f].unit}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4">
                    <Note>These are starting suggestions, not live market prices yet. You can switch to your own prices at any time.</Note>
                  </div>
                </div>
              )}
              {!Object.keys(errors).length && <Earnings prices={prices} fields={fields} count={draft.count ?? 1} />}
            </div>
          ),
        },
        {
          id: 'cancellation',
          title: 'What’s your cancellation policy?',
          subtitle: 'Drivers see this next to the Reserve button. Flexible spaces get booked more.',
          valid: !!policy,
          body: (
            <ChoiceCards
              label="Cancellation policy"
              options={CANCELLATION_POLICIES}
              value={draft.cancellation}
              onChange={(cancellation) => update({ cancellation })}
            />
          ),
        },
      ]}
    />
  )
}

function Earnings({ prices, fields, count }) {
  const f = fields.includes('day') ? 'day' : 'month'
  const gross = Number(prices[f]) || 0
  const net = gross * (1 - HOST_COMMISSION_RATE)
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 p-5 text-white shadow-xl shadow-brand-900/20">
      <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-brand-400/25 blur-2xl" />
      <p className="font-body relative text-sm text-brand-100">
        You earn per {f === 'day' ? 'day' : 'month'}
        {count > 1 ? ', per space' : ''}
      </p>
      <p className="relative mt-1 text-3xl font-extrabold text-accent-300">{inr(net)}</p>
      <p className="font-body relative mt-1 text-xs text-brand-200/80">
        {inr(gross)} minus {HOST_COMMISSION_RATE * 100}% SpareSpot commission. Paid out weekly to your UPI or bank.
      </p>
    </div>
  )
}

/**
 * AI feature 2 (smart pricing): prices based on live listings near this space.
 * The server compares nearby spaces and asks the AI for prices with reasons (server/src/services/aiPricing.js).
 * "Use these prices" switches to your own prices, filled in with the AI's numbers, so the host can still edit them.
 */
function AiPricing({ draft, fields, update }) {
  const [state, setState] = useState({ status: 'idle', error: '' })
  const ctrl = useRef(null)
  useEffect(() => () => ctrl.current?.abort(), [])
  // The last answer is kept in the draft (autosaved), so it is still there after a reload.
  const advice = draft.aiPricing?.result ?? null

  const ask = async () => {
    ctrl.current?.abort()
    ctrl.current = new AbortController()
    setState({ status: 'loading', error: '' })
    try {
      const result = await suggestPricing(draft, ctrl.current.signal)
      update({ aiPricing: { result, applied: false } })
      setState({ status: 'idle', error: '' })
    } catch (err) {
      if (err.name !== 'AbortError') setState({ status: 'idle', error: err.message })
    }
  }

  const apply = () => update({ pricingMode: 'manual', prices: { ...draft.prices, ...advice.prices }, aiPricing: { result: advice, applied: true } })
  const loading = state.status === 'loading'
  const applied = draft.aiPricing?.applied && draft.pricingMode === 'manual' && fields.every((f) => Number(draft.prices?.[f]) === advice?.prices?.[f])

  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-brand-200 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-700">
          <Icon name="sparkles" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink">Smart pricing with AI</p>
          <p className="font-body text-sm text-mist-600">Prices based on live parking spaces near your PIN code {draft.pincode}.</p>
        </div>
        <button type="button" onClick={ask} disabled={loading} className="btn-primary flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-70">
          <Icon name={loading ? 'spinner' : 'sparkles'} className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Checking your area…' : advice ? 'Ask again' : 'Get AI price'}
        </button>
      </div>

      {state.error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-600">
          {state.error}
        </p>
      )}

      {advice && !loading && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {fields.map((f) => (
              <div key={f} className="rounded-2xl bg-gradient-to-br from-brand-50 to-white p-3 ring-1 ring-brand-100">
                <span className="text-xs font-semibold text-mist-600">{PRICE_LABELS[f].label}</span>
                <p className="text-xl font-extrabold text-brand-800">{inr(advice.prices[f])}</p>
                <p className="font-body text-xs text-mist-500">
                  {advice.market?.[f] ? `Area typical ${inr(advice.market[f])}` : PRICE_LABELS[f].unit}
                </p>
              </div>
            ))}
          </div>
          {advice.headline && <p className="font-semibold text-ink">{advice.headline}</p>}
          {advice.reasons?.length > 0 && (
            <ul className="font-body space-y-1.5 text-sm text-mist-700">
              {advice.reasons.map((r) => (
                <li key={r} className="flex gap-2">
                  <Icon name="check" className="mt-0.5 size-4 shrink-0 text-accent-600" /> {r}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-body text-xs text-mist-500">
              Based on {advice.basedOn.count} live space{advice.basedOn.count === 1 ? '' : 's'} in {advice.basedOn.area}
              {advice.basedOn.samePincode ? ` (${advice.basedOn.samePincode} in your PIN code)` : ''} · {advice.confidence} confidence
            </p>
            {applied ? (
              <span className="flex items-center gap-1.5 text-sm font-bold text-accent-700">
                <Icon name="checkCircle" className="size-5" /> Using these prices
              </span>
            ) : (
              <button type="button" onClick={apply} className="rounded-xl bg-brand-100 px-4 py-2 text-sm font-bold text-brand-800 hover:bg-brand-200">
                Use these prices
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
