import Icon from '../../../components/Icon.jsx'
import { ChoiceCards, Note, QuestionFlow } from '../../../components/rent-out/ui.jsx'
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
              ? 'We’ve filled in our suggestions — change any of them.'
              : 'Based on your space type, vehicle size, cover and EV charger.',
          valid: pricesOk,
          body: (
            <div className="space-y-6">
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
