import Icon from '../../../components/Icon.jsx'
import PinMap from '../../../components/rent-out/PinMap.jsx'
import { ChoiceCards, Note, QuestionFlow } from '../../../components/rent-out/ui.jsx'
import { inr } from '../../../lib/earnings.js'
import { ACCESS_METHODS, BOOKING_TYPES, CANCELLATION_POLICIES, VEHICLE_SIZES, describeSchedule } from '../../../lib/listingOptions.js'
import { PRICE_LABELS } from '../../../lib/pricing.js'
import { SPACE_TYPES } from '../../../lib/spaceTypes.js'
import { effectivePrices, isReviewComplete, priceFieldsFor, todayIso } from '../../../lib/listingRules.js'

const GO_LIVE = [
  { id: 'asap', label: 'Right away', hint: 'Live on the map as soon as you publish', icon: 'bolt' },
  { id: 'date', label: 'Choose a date', hint: 'Appears on the map from a later date', icon: 'calendar' },
]

export default function StepReview({ draft, update, goTo }) {
  const type = SPACE_TYPES.find((t) => t.id === draft.spaceType)
  const size = VEHICLE_SIZES.find((v) => v.id === draft.vehicleSize)
  const access = ACCESS_METHODS.find((a) => a.id === draft.accessMethod)
  const bookings = BOOKING_TYPES.find((b) => b.id === draft.bookingType)
  const prices = effectivePrices(draft)
  const fields = priceFieldsFor(draft.bookingType)
  const priceText = fields.map((f) => `${inr(Number(prices[f]))} ${PRICE_LABELS[f].unit}`).join(' · ')
  const lead = fields.includes('hour') ? 'hour' : 'month'
  const a = draft.address ?? {}
  const fullAddress = [a.line1, a.building, a.street, a.landmark && `near ${a.landmark}`, draft.location?.district, draft.pincode].filter(Boolean).join(', ')
  const tags = [
    draft.covered ? 'Covered' : 'Open air',
    draft.wellLit && 'Well-lit',
    draft.cctv && 'CCTV',
    draft.evShare && 'EV charging',
    access && (draft.accessMethod === 'open' ? 'Open access' : 'Secure entry'),
  ].filter(Boolean)
  const badDate = draft.goLive === 'date' && draft.goLiveDate && draft.goLiveDate < todayIso()

  const goLiveOk = isReviewComplete(draft)

  return (
    <div className="space-y-6">
      <QuestionFlow
        questions={[
          {
            id: 'goLive',
            title: 'When do you want your space to be bookable?',
            valid: goLiveOk,
            body: (
              <>
                <ChoiceCards label="Go live" columns={2} options={GO_LIVE} value={draft.goLive} onChange={(goLive) => update({ goLive })} />
                {draft.goLive === 'date' && (
                  <label className="mt-4 block max-w-xs">
                    <span className="text-sm font-semibold text-mist-700">Start date</span>
                    <div className={`field mt-1.5 ${badDate ? '!shadow-[inset_0_0_0_1.5px_var(--color-red-500)]' : ''}`}>
                      <input
                        type="date"
                        min={todayIso()}
                        value={draft.goLiveDate ?? ''}
                        onChange={(e) => update({ goLiveDate: e.target.value })}
                        className="w-full bg-transparent px-3.5 py-2.5 font-semibold outline-none"
                      />
                    </div>
                    {badDate && <p className="mt-1.5 text-sm font-medium text-red-600">Pick today or a later date.</p>}
                  </label>
                )}
                <div className="mt-4">
                  <Note>Drivers can find and book your space on the map as soon as you publish. You can change anything later.</Note>
                </div>
              </>
            ),
          },
          {
            id: 'preview',
            title: 'Take a look at your listing',
            subtitle: 'This is how drivers will see it in search.',
            valid: true,
            body: (
              <>
                {/* Search-result style preview */}
                <article className="card overflow-hidden">
                  <div className="flex flex-col sm:flex-row">
                    <div className="relative aspect-[16/10] bg-gradient-to-br from-brand-100 to-brand-200 sm:aspect-auto sm:w-48 sm:shrink-0">
                      {draft.photos?.[0] ? (
                        <img src={draft.photos[0]} alt="Cover" className="absolute inset-0 h-full w-full object-cover" />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-brand-600">
                          <Icon name="image" className="size-8" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 p-4">
                      <p className="text-xs font-bold tracking-wide text-brand-600 uppercase">{draft.location?.area ?? draft.pincode}</p>
                      <h3 className="mt-0.5 font-extrabold">{type?.label}</h3>
                      <p className="font-body text-sm text-mist-500">Fits up to: {size?.label}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {tags.map((t) => (
                          <span key={t} className="rounded-lg bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-100">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-brand-100 p-4 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l">
                      <span className="text-xs text-mist-500">From</span>
                      <span className="text-xl font-extrabold text-brand-800">
                        {inr(Number(prices[lead]))}
                        <span className="text-xs font-semibold text-mist-500">/{lead === 'hour' ? 'hr' : 'mo'}</span>
                      </span>
                    </div>
                  </div>
                </article>

                {draft.coords && <PinMap readOnly value={draft.coords} zoom={16} className="mt-4 h-48" />}

                <dl className="card mt-4 divide-y divide-brand-100">
                  <Row icon="pin" label="Address" value={fullAddress} onEdit={() => goTo(4)} />
                  <Row
                    icon={type?.icon ?? 'parking'}
                    label="Space"
                    value={`${draft.count} × ${type?.label} · fits up to ${size?.label}`}
                    onEdit={() => goTo(0)}
                  />
                  <Row
                    icon="roof"
                    label="Includes"
                    value={[
                      draft.covered ? 'Covered' : 'Open air',
                      draft.wellLit && 'Well-lit',
                      draft.cctv && 'CCTV',
                      draft.evCharger ? (draft.evShare ? 'EV charger (shared)' : 'EV charger (not shared)') : 'No EV charger',
                      access?.label,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onEdit={() => goTo(1)}
                  />
                  <Row
                    icon="calendar"
                    label="Availability"
                    value={`${bookings?.label} · ${describeSchedule(draft.availability)} · ${draft.multiEntry ? 'Drivers can come and go' : 'One entry per booking'}`}
                    onEdit={() => goTo(2)}
                  />
                  <Row icon="rupee" label="Price" value={priceText} onEdit={() => goTo(3)} />
                  <Row
                    icon="shield"
                    label="Cancellation"
                    value={CANCELLATION_POLICIES.find((p) => p.id === draft.cancellation)?.hint ?? '—'}
                    onEdit={() => goTo(3)}
                  />
                  <Row icon="info" label="Description" value={draft.description?.trim() || '—'} onEdit={() => goTo(4)} />
                  {draft.nearby?.length > 0 && <Row icon="pin" label="Nearby" value={draft.nearby.join(' · ')} onEdit={() => goTo(4)} />}
                  <Row
                    icon="image"
                    label="Photos"
                    value={draft.photos?.length ? `${draft.photos.length} photo${draft.photos.length > 1 ? 's' : ''}` : 'No photos yet'}
                    onEdit={() => goTo(4)}
                  />
                </dl>
              </>
            ),
          },
        ]}
      />

      <Note icon="shield">
        <strong>Note:</strong> by publishing you confirm you have the right to rent out this space. We may ask for ID or a society NOC later.
      </Note>
    </div>
  )
}

function Row({ icon, label, value, onEdit }) {
  return (
    <div className="flex items-start gap-3 p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
        <Icon name={icon} className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs font-semibold text-mist-500">{label}</dt>
        <dd className="mt-0.5 text-sm font-semibold break-words">{value}</dd>
      </div>
      <button type="button" onClick={onEdit} className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50">
        Edit
      </button>
    </div>
  )
}
