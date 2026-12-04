import { useEffect, useRef, useState } from 'react'
import Icon from '../../../components/Icon.jsx'
import { ChoiceCards, QuestionFlow, Stepper } from '../../../components/rent-out/ui.jsx'
import { PIN_FORMAT, lookupPincode } from '../../../lib/pincode.js'
import { SPACE_TYPES } from '../../../lib/spaceTypes.js'

/** What to show for a PIN before (or instead of) the online lookup. */
function initialPinState(value, draft) {
  if (value.length < 6) return { status: 'idle' }
  if (!PIN_FORMAT.test(value)) return { status: 'format' }
  // Already verified in this draft: show it straight away (re-checked in the background).
  if (draft?.pinStatus === 'valid' && draft.location) return { status: 'valid', ...draft.location }
  return { status: 'checking' }
}

export default function StepSpace({ draft, update }) {
  const [pin, setPin] = useState(() => initialPinState(draft.pincode ?? '', draft))
  const lookupRef = useRef(null)

  // Keep the verification result in the draft so other steps (and Continue) can use it.
  const applyPin = (next) => {
    setPin(next)
    update({
      pinStatus: next.status,
      location: next.status === 'valid' ? { area: next.area, district: next.district, state: next.state } : null,
    })
  }

  const verifyPin = (value) => {
    lookupRef.current?.abort()
    const next = initialPinState(value)
    applyPin(next)
    if (next.status !== 'checking') return
    const controller = new AbortController()
    lookupRef.current = controller
    lookupPincode(value, controller.signal)
      .then(applyPin)
      .catch(() => {})
  }

  // Re-check a PIN restored from a saved draft.
  useEffect(() => {
    const value = draft.pincode ?? ''
    if (value.length !== 6 || !PIN_FORMAT.test(value)) return
    const controller = new AbortController()
    lookupRef.current = controller
    lookupPincode(value, controller.signal)
      .then((res) => {
        // Don't downgrade an earlier successful check just because the network is down now.
        if (res.status === 'unverified' && draft.pinStatus === 'valid') return
        applyPin(res)
      })
      .catch(() => {})
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onPinChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6)
    update({ pincode: value })
    verifyPin(value)
  }

  const pinOk = pin.status === 'valid' || pin.status === 'unverified'
  const bad = pin.status === 'invalid' || pin.status === 'format'

  const type = SPACE_TYPES.find((t) => t.id === draft.spaceType)
  const count = draft.count ?? 1

  return (
    <QuestionFlow
      questions={[
        {
          id: 'pincode',
          title: 'What is your PIN code?',
          subtitle: 'We use it to show your space to drivers nearby.',
          valid: pinOk,
          body: (
            <>
              <div className={`field flex items-center ${bad ? '!shadow-[inset_0_0_0_1.5px_var(--color-red-500)]' : ''}`}>
                <span className="grid place-items-center pl-4 text-brand-600">
                  <Icon name="pin" className="size-5" />
                </span>
                <input
                  value={draft.pincode ?? ''}
                  onChange={onPinChange}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  placeholder="560102"
                  aria-label="6-digit PIN code"
                  aria-invalid={bad}
                  aria-describedby="pin-status"
                  className="w-full bg-transparent px-3 py-3.5 font-mono text-xl font-semibold tracking-[0.35em] outline-none placeholder:text-mist-300"
                />
                <span className="pr-4">
                  <PinBadge status={pin.status} />
                </span>
              </div>
              <div id="pin-status" className="mt-3" aria-live="polite">
                <PinMessage pin={pin} length={(draft.pincode ?? '').length} />
              </div>
            </>
          ),
        },
        {
          id: 'spaceType',
          title: 'What type of space do you have?',
          valid: !!type,
          body: <ChoiceCards label="Type of space" columns={2} options={SPACE_TYPES} value={draft.spaceType} onChange={(spaceType) => update({ spaceType })} />,
        },
        {
          id: 'count',
          title: 'How many spaces are available to rent out?',
          valid: count >= 1,
          body: <Stepper label="Number of spaces" value={count} onChange={(count) => update({ count })} unit={(n) => (n === 1 ? 'space' : 'spaces')} />,
        },
      ]}
    />
  )
}

function PinBadge({ status }) {
  if (status === 'checking') return <Icon name="spinner" className="size-5 animate-spin text-brand-500" />
  if (status === 'valid')
    return (
      <span className="grid size-6 place-items-center rounded-full bg-brand-500 text-white">
        <Icon name="check" className="size-4" />
      </span>
    )
  if (status === 'invalid' || status === 'format') return <Icon name="alert" className="size-5 text-red-500" />
  return null
}

function PinMessage({ pin, length }) {
  switch (pin.status) {
    case 'checking':
      return <p className="font-body text-sm text-mist-500">Checking PIN code…</p>
    case 'valid':
      return (
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-50 to-accent-50 p-3 ring-1 ring-brand-200">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
            <Icon name="pin" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-brand-900">{pin.area}</p>
            <p className="font-body truncate text-xs text-mist-600">
              {pin.district}, {pin.state}
            </p>
          </div>
          <span className="ml-auto shrink-0 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white">Verified</span>
        </div>
      )
    case 'invalid':
      return (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          This PIN code is wrong — it doesn’t match any area in India. Please check and try again.
        </p>
      )
    case 'format':
      return (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          Indian PIN codes are 6 digits and don’t start with 0.
        </p>
      )
    case 'unverified':
      return (
        <p className="font-body flex items-start gap-2 rounded-xl bg-mist-100 p-3 text-sm text-mist-700 ring-1 ring-mist-200">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          We couldn’t verify this PIN code right now. You can continue — we’ll check it before your listing goes live.
        </p>
      )
    default:
      return (
        <p className="font-body text-sm text-mist-500">{length ? `${6 - length} more digit${6 - length === 1 ? '' : 's'}` : 'Enter your 6-digit PIN code'}</p>
      )
  }
}
