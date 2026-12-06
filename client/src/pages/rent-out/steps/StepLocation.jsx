import { useEffect, useRef, useState } from 'react'
import Icon from '../../../components/Icon.jsx'
import PinMap from '../../../components/rent-out/PinMap.jsx'
import { ChoiceCards, Note, QuestionFlow } from '../../../components/rent-out/ui.jsx'
import { INDIA_CENTER, geocodePincode } from '../../../lib/geocode.js'
import { PHOTO_TYPES, toResizedDataUrl } from '../../../lib/image.js'
import { writeDescription } from '../../../lib/aiApi.js'
import { ACCESS_METHODS } from '../../../lib/listingOptions.js'
import { DESCRIPTION_MAX, DESCRIPTION_MIN, MAX_NEARBY } from '../../../lib/listingRules.js'

const MAX_PHOTOS = 6
const MAX_PHOTO_BYTES = 10 * 1024 * 1024 // before we shrink it

export default function StepLocation({ draft, update }) {
  const address = draft.address ?? {}
  const [geo, setGeo] = useState(draft.coords ? 'done' : 'loading') // loading | done | failed
  const [photoError, setPhotoError] = useState('')
  const fileRef = useRef(null)

  const setAddress = (patch) => update({ address: { ...address, ...patch } })

  // Pre-fill the area from the verified PIN code.
  useEffect(() => {
    if (!address.street && draft.location?.area) setAddress({ street: draft.location.area })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Centre the map on the PIN code the first time.
  useEffect(() => {
    if (draft.coords) return
    let live = true
    geocodePincode(draft.pincode, draft.location?.area).then((c) => {
      if (!live) return
      if (c) {
        update({ coords: c })
        setGeo('done')
      } else setGeo('failed')
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const photos = draft.photos ?? []
  const addPhotos = async (e) => {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    setPhotoError('')
    const room = MAX_PHOTOS - photos.length
    if (files.length > room) setPhotoError(`You can add up to ${MAX_PHOTOS} photos.`)
    const added = []
    for (const file of files.slice(0, room)) {
      if (!PHOTO_TYPES.includes(file.type)) {
        setPhotoError('Use JPG, PNG or WebP photos.')
        continue
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setPhotoError('Each photo must be 10 MB or smaller.')
        continue
      }
      try {
        added.push(await toResizedDataUrl(file))
      } catch (err) {
        setPhotoError(err.message)
      }
    }
    if (added.length) update({ photos: [...photos, ...added] })
  }
  const removePhoto = (i) => update({ photos: photos.filter((_, j) => j !== i) })
  const makeCover = (i) => update({ photos: [photos[i], ...photos.filter((_, j) => j !== i)] })

  const city = draft.location ? `${draft.location.district}, ${draft.location.state} · ${draft.pincode}` : `PIN ${draft.pincode}`

  const access = ACCESS_METHODS.find((m) => m.id === draft.accessMethod)
  const description = draft.description?.trim() ?? ''

  return (
    <QuestionFlow
      questions={[
        {
          id: 'address',
          title: 'What’s the address of your space?',
          subtitle: 'Drivers only see the full address after they book.',
          valid: !!address.line1?.trim() && !!address.street?.trim(),
          body: (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Text
                  label="Flat / house no. / building"
                  required
                  value={address.line1}
                  onChange={(line1) => setAddress({ line1 })}
                  placeholder="e.g. Flat 402, Tower B"
                  autoComplete="address-line1"
                />
                <Text
                  label="Society or building name"
                  value={address.building}
                  onChange={(building) => setAddress({ building })}
                  placeholder="e.g. Green Glen Apartments"
                />
                <Text
                  label="Street and area"
                  required
                  value={address.street}
                  onChange={(street) => setAddress({ street })}
                  placeholder="e.g. 27th Main, HSR Layout"
                  autoComplete="address-line2"
                  className="sm:col-span-2"
                />
                <Text
                  label="Nearby landmark"
                  value={address.landmark}
                  onChange={(landmark) => setAddress({ landmark })}
                  placeholder="e.g. Opposite BDA Complex"
                />
                <Text label="Parking spot number" value={address.spotNumber} onChange={(spotNumber) => setAddress({ spotNumber })} placeholder="e.g. B1-112" />
              </div>
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-100">
                <Icon name="pin" className="size-3.5" /> {city}
              </p>
            </>
          ),
        },
        {
          id: 'pin',
          title: 'Place the pin on the map',
          subtitle: 'Put it on the entrance drivers should use.',
          valid: !!draft.coords,
          body: (
            <>
              {geo === 'loading' && !draft.coords ? (
                <div className="grid h-80 place-items-center rounded-2xl bg-brand-50 ring-1 ring-brand-100">
                  <p className="font-body flex items-center gap-2 text-sm text-mist-600">
                    <Icon name="spinner" className="size-5 animate-spin text-brand-500" /> Finding {draft.location?.area ?? 'your area'} on the map…
                  </p>
                </div>
              ) : (
                <>
                  <PinMap
                    className="h-80 sm:h-96"
                    value={draft.coords ?? INDIA_CENTER}
                    zoom={draft.coords ? 16 : 4}
                    onChange={(coords) => {
                      update({ coords })
                      setGeo('done')
                    }}
                  />
                  {geo === 'failed' && !draft.coords && (
                    <div className="mt-3">
                      <Note tone="mist" icon="alert">
                        We couldn’t find your PIN code on the map. Use “Use my location” or drag the map to your space.
                      </Note>
                    </div>
                  )}
                </>
              )}
              <p className="font-body mt-3 text-xs text-mist-500">We only share the exact location with a driver once their booking is confirmed.</p>
            </>
          ),
        },
        {
          id: 'access',
          title: 'How do drivers get in?',
          valid: !!access,
          body: (
            <>
              <ChoiceCards
                label="Access"
                columns={2}
                options={ACCESS_METHODS}
                value={draft.accessMethod}
                onChange={(accessMethod) => update({ accessMethod })}
              />
              <label className="mt-4 block">
                <span className="text-sm font-semibold text-mist-700">Entry instructions for drivers</span>
                <div className="field mt-1.5">
                  <textarea
                    rows={3}
                    value={draft.accessNotes ?? ''}
                    onChange={(e) => update({ accessNotes: e.target.value.slice(0, 500) })}
                    placeholder="e.g. Enter from Gate 2, show the booking code to the guard, spot B1-112 is in basement 1 on the left."
                    className="w-full resize-y bg-transparent px-3.5 py-2.5 outline-none placeholder:text-mist-400"
                  />
                </div>
              </label>
              <AiDescription kind="entry" value={draft.accessNotes ?? ''} onChange={(accessNotes) => update({ accessNotes })} draft={draft} />
            </>
          ),
        },
        {
          id: 'description',
          title: 'Tell drivers about your space',
          subtitle: 'This is the first thing drivers read on your listing.',
          valid: description.length >= DESCRIPTION_MIN,
          body: (
            <>
              <Description value={draft.description ?? ''} onChange={(description) => update({ description })} draft={draft} />
              <Nearby value={draft.nearby ?? []} onChange={(nearby) => update({ nearby })} />
            </>
          ),
        },
        {
          id: 'photos',
          title: 'Show drivers your space',
          subtitle: `Add up to ${MAX_PHOTOS} photos. The first one is your cover photo.`,
          valid: true,
          body: (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((src, i) => (
                  <figure key={src.slice(-40) + i} className="group relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-brand-100">
                    <img src={src} alt={`Parking space photo ${i + 1}`} className="h-full w-full object-cover" />
                    {i === 0 ? (
                      <span className="absolute top-2 left-2 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white shadow">Cover photo</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => makeCover(i)}
                        className="absolute top-2 left-2 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-brand-800 shadow hover:bg-white"
                      >
                        Make cover
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      aria-label={`Remove photo ${i + 1}`}
                      className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-white/90 text-red-600 shadow hover:bg-white"
                    >
                      <Icon name="trash" className="size-4" />
                    </button>
                  </figure>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="grid aspect-[4/3] place-items-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 text-brand-700 transition hover:border-brand-400 hover:bg-brand-50"
                  >
                    <span className="flex flex-col items-center gap-1.5 text-sm font-bold">
                      <span className="grid size-11 place-items-center rounded-xl bg-white shadow-sm">
                        <Icon name="image" className="size-5" />
                      </span>
                      {photos.length ? 'Add more' : 'Add photos'}
                    </span>
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept={PHOTO_TYPES.join(',')} multiple onChange={addPhotos} className="hidden" />
              {photoError && <p className="mt-2 text-sm font-medium text-red-600">{photoError}</p>}
              {!photos.length && (
                <div className="mt-3">
                  <Note>Photos are optional, but drivers are far more likely to book a space they can see. Show the entrance and the spot itself.</Note>
                </div>
              )}
            </>
          ),
        },
        {
          id: 'permission',
          title: 'Permission to rent out',
          valid: draft.permission === true,
          body: (
            <>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-1 transition ${
                  draft.permission ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white ring-mist-200 hover:ring-brand-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={!!draft.permission}
                  onChange={(e) => update({ permission: e.target.checked })}
                  className="mt-0.5 size-5 shrink-0 accent-brand-600"
                />
                <span className="text-sm">
                  <span className="font-bold">I have permission to rent out this space</span>
                  <span className="text-red-600"> *</span>
                  <span className="mt-0.5 block text-mist-500">From my housing society / RWA or the building owner, where needed.</span>
                </span>
              </label>
              <div className="mt-3">
                <Note icon="shield">We may ask for ID and a society NOC or owner’s letter later, if a driver or your society raises a concern.</Note>
              </div>
            </>
          ),
        },
      ]}
    />
  )
}

function Description({ value, onChange, draft }) {
  const length = value.trim().length
  const short = length > 0 && length < DESCRIPTION_MIN
  return (
    <div>
    <label className="block">
      <span className="text-sm font-semibold text-mist-700">
        Description<span className="text-red-600"> *</span>
      </span>
      <div className={`field mt-1.5 ${short ? '!shadow-[inset_0_0_0_1.5px_var(--color-amber-500)]' : ''}`}>
        <textarea
          rows={4}
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, DESCRIPTION_MAX))}
          aria-required
          placeholder={'Write in your own words or as points, e.g.\n- basement, covered\n- 2 min from metro\n- SUV fits, no tempo\n- guard 24 hours'}
          className="w-full resize-y bg-transparent px-3.5 py-2.5 outline-none placeholder:text-mist-400"
        />
      </div>
      <span className={`mt-1.5 flex justify-between text-xs ${short ? 'font-medium text-amber-700' : 'text-mist-500'}`}>
        <span>
          {short
            ? `Write at least ${DESCRIPTION_MIN} characters (${DESCRIPTION_MIN - length} to go).`
            : 'Points or your own words are fine. AI can turn them into a description below.'}
        </span>
        <span className="shrink-0 pl-3 tabular-nums">
          {value.length}/{DESCRIPTION_MAX}
        </span>
      </span>
    </label>
    <AiDescription value={value} onChange={onChange} draft={draft} />
    </div>
  )
}

// Wording for the two boxes the AI writer helps with.
const AI_WRITER = {
  description: {
    max: DESCRIPTION_MAX,
    improveHint: 'Done? AI will read your points and write a friendly, easy-to-read description from them. It won’t add anything you didn’t say.',
    emptyHint: 'Tip: just type a few points in your own words above (any language), then let AI write the description. Or let AI draft it from your listing details.',
    improveLabel: 'Write description from my points',
    improved: 'Your description, written by AI from your points',
    draft: 'AI draft',
    check: 'Check it’s all true before you use it. You can still edit it afterwards.',
  },
  entry: {
    max: 500,
    improveHint: 'Let AI turn your notes into one clear, easy-to-follow paragraph. Gate and slot numbers stay the same.',
    improveLabel: 'Improve with AI',
    emptyHint: 'AI can draft simple entry directions from how drivers get in. Add your gate and slot details after.',
    improved: 'AI-improved instructions',
    draft: 'AI draft instructions',
    check: 'Check every gate, floor and slot number before you use it. You can still edit it afterwards.',
  },
}

/**
 * AI feature 3 (listing writer), used for the description and the entry instructions. The host writes in their
 * own words first; the AI then offers a friendlier, clearer version that keeps their facts
 * (server/src/services/aiDescription.js). With nothing written yet, it can write a first draft from the listing details.
 * The host always chooses: "Use this" replaces their text, "Keep mine" closes the suggestion.
 */
function AiDescription({ value, onChange, draft, kind = 'description' }) {
  const words = AI_WRITER[kind]
  const [state, setState] = useState({ status: 'idle', error: '', suggestion: null })
  const ctrl = useRef(null)
  useEffect(() => () => ctrl.current?.abort(), [])
  const hasText = value.trim().length >= 5
  const loading = state.status === 'loading'

  const ask = async () => {
    ctrl.current?.abort()
    ctrl.current = new AbortController()
    setState({ status: 'loading', error: '', suggestion: null })
    try {
      const suggestion = await writeDescription(draft, hasText ? value : '', ctrl.current.signal, kind)
      setState({ status: 'idle', error: '', suggestion })
    } catch (err) {
      if (err.name !== 'AbortError') setState({ status: 'idle', error: err.message, suggestion: null })
    }
  }
  const use = () => {
    onChange(state.suggestion.description.slice(0, words.max))
    setState({ status: 'idle', error: '', suggestion: null })
  }
  const dismiss = () => setState({ status: 'idle', error: '', suggestion: null })
  const s = state.suggestion

  return (
    <div className="mt-3">
      {!s && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand-50/70 p-3 ring-1 ring-brand-100">
          <Icon name="sparkles" className="size-5 shrink-0 text-brand-600" />
          <p className="font-body min-w-0 flex-1 text-sm text-brand-900">
            {hasText ? words.improveHint : words.emptyHint}
          </p>
          <button type="button" onClick={ask} disabled={loading} className="btn-primary flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-70">
            <Icon name={loading ? 'spinner' : 'sparkles'} className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Writing…' : hasText ? words.improveLabel : 'Write it for me'}
          </button>
        </div>
      )}
      {state.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-600">
          {state.error}
        </p>
      )}
      {s && (
        <div className="rounded-2xl bg-white p-4 ring-2 ring-brand-200">
          <p className="flex items-center gap-2 text-sm font-bold text-brand-700">
            <Icon name="sparkles" className="size-4" /> {s.mode === 'improved' ? words.improved : words.draft}
          </p>
          <p className="font-body mt-2 whitespace-pre-line text-ink">{s.description}</p>
          {s.improvements?.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {s.improvements.map((i) => (
                <li key={i} className="flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-800 ring-1 ring-accent-200">
                  <Icon name="check" className="size-3.5" /> {i}
                </li>
              ))}
            </ul>
          )}
          <p className="font-body mt-3 text-xs text-mist-500">{words.check}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={use} className="btn-primary rounded-xl px-4 py-2 text-sm font-bold">
              Use this
            </button>
            <button type="button" onClick={dismiss} className="rounded-xl px-4 py-2 text-sm font-bold text-mist-600 ring-1 ring-mist-200 hover:bg-mist-50">
              {hasText ? 'Keep mine' : 'No thanks'}
            </button>
            <button type="button" onClick={ask} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">
              <Icon name="sparkles" className="size-4" /> Try again
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Up to MAX_NEARBY short place names: metro stations, offices, malls, hospitals. */
function Nearby({ value, onChange }) {
  const [text, setText] = useState('')
  const add = () => {
    const name = text.trim().replace(/\s+/g, ' ').slice(0, 60)
    if (!name || value.length >= MAX_NEARBY || value.some((v) => v.toLowerCase() === name.toLowerCase())) return setText('')
    onChange([...value, name])
    setText('')
  }
  return (
    <div className="mt-5">
      <span className="text-sm font-semibold text-mist-700">What’s nearby?</span>
      <span className="font-body block text-xs text-mist-500">
        Places drivers might be heading to, like a metro station, office park, mall or hospital. Up to {MAX_NEARBY}.
      </span>
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {value.map((v) => (
            <li
              key={v}
              className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1 pl-3 text-sm font-semibold text-brand-800 ring-1 ring-brand-100"
            >
              {v}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== v))}
                aria-label={`Remove ${v}`}
                className="grid size-6 place-items-center rounded-full text-brand-600 hover:bg-brand-100"
              >
                <Icon name="close" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {value.length < MAX_NEARBY && (
        <div className="mt-2 flex gap-2">
          <div className="field flex-1">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  add()
                }
              }}
              aria-label="Nearby place"
              placeholder="e.g. HSR Layout metro station"
              className="w-full bg-transparent px-3.5 py-2.5 outline-none placeholder:text-mist-400"
            />
          </div>
          <button
            type="button"
            onClick={add}
            disabled={!text.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-4 text-sm font-bold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100 disabled:opacity-45"
          >
            <Icon name="plus" className="size-4" /> Add
          </button>
        </div>
      )}
    </div>
  )
}

function Text({ label, required, value, onChange, placeholder, autoComplete, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-semibold text-mist-700">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      <div className="field mt-1.5">
        <input
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value.slice(0, 120))}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-required={required}
          className="w-full bg-transparent px-3.5 py-2.5 outline-none placeholder:text-mist-400"
        />
      </div>
    </label>
  )
}
