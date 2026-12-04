import { useState } from 'react'
import Icon from '../../../components/Icon.jsx'
import { ChoiceCards, Modal, Note, QuestionFlow } from '../../../components/rent-out/ui.jsx'
import { BOOKING_TYPES, DAYS, SCHEDULES, defaultCustomSchedule, describeSchedule } from '../../../lib/listingOptions.js'
import { customScheduleOk, validDay } from '../../../lib/listingRules.js'

const ENTRY_OPTIONS = [
  {
    id: 'multi',
    label: 'Yes, in and out any time',
    badge: 'Drivers prefer this',
    hint: 'Multi-entry: the space stays theirs for the whole booking',
    icon: 'arrow',
  },
  { id: 'single', label: 'No, one entry only', hint: 'Once they drive out, the booking ends', icon: 'lock' },
]

export default function StepAvailability({ draft, update }) {
  const availability = draft.availability ?? {}
  const [editing, setEditing] = useState(null) // working copy of the custom schedule while the dialog is open

  const chooseSchedule = (schedule) => {
    if (schedule === 'custom') {
      setEditing(structuredClone(availability.custom ?? defaultCustomSchedule()))
      return
    }
    update({ availability: { ...availability, schedule } })
  }

  const confirmCustom = () => {
    update({ availability: { schedule: 'custom', custom: editing } })
    setEditing(null)
  }

  const setDay = (id, patch) => setEditing((s) => ({ ...s, [id]: { ...s[id], ...patch } }))

  const bookings = BOOKING_TYPES.find((b) => b.id === draft.bookingType)
  const scheduleOk = !!availability.schedule && (availability.schedule !== 'custom' || customScheduleOk(availability.custom))

  return (
    <div>
      <QuestionFlow
        questions={[
          {
            id: 'bookingType',
            title: 'What type of bookings do you want?',
            valid: !!bookings,
            body: <ChoiceCards label="Booking type" options={BOOKING_TYPES} value={draft.bookingType} onChange={(bookingType) => update({ bookingType })} />,
          },
          {
            id: 'schedule',
            title: 'When is your space free?',
            subtitle: 'You can change this at any time.',
            valid: scheduleOk,
            body: (
              <>
                <ChoiceCards
                  label="Availability"
                  options={SCHEDULES.map((s) => (s.id === 'custom' && availability.schedule === 'custom' ? { ...s, hint: describeSchedule(availability) } : s))}
                  value={availability.schedule}
                  onChange={chooseSchedule}
                  trailing={(o) => (o.id === 'custom' ? <Icon name="chevron" className="mr-6 size-5 -rotate-90 text-mist-400" /> : null)}
                />
                {availability.schedule === 'working' && (
                  <div className="mt-4">
                    <Note>Bookings always end before your window closes, so your spot is free when you get home.</Note>
                  </div>
                )}
              </>
            ),
          },
          {
            id: 'multiEntry',
            title: 'Can drivers come and go during their booking?',
            subtitle: 'For example, leave for lunch and park again in the same space.',
            valid: draft.multiEntry != null,
            body: (
              <ChoiceCards
                label="Entry and exit"
                columns={2}
                options={ENTRY_OPTIONS}
                value={draft.multiEntry == null ? undefined : draft.multiEntry ? 'multi' : 'single'}
                onChange={(id) => update({ multiEntry: id === 'multi' })}
              />
            ),
          },
        ]}
      />

      <Modal
        open={!!editing}
        title="Set your custom availability"
        onClose={() => setEditing(null)}
        footer={
          <button
            type="button"
            onClick={confirmCustom}
            disabled={!editing || !customScheduleOk(editing)}
            className="btn-primary w-full rounded-xl py-3 font-bold disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            Confirm
          </button>
        }
      >
        <p className="font-body text-sm text-mist-600">Choose the days and times your space is free for drivers.</p>
        {editing && (
          <ul className="mt-4 space-y-2.5">
            {DAYS.map((d) => {
              const day = editing[d.id]
              const bad = !validDay(day)
              return (
                <li key={d.id} className={`rounded-2xl p-3.5 ring-1 transition ${day.on ? 'bg-brand-50/60 ring-brand-200' : 'bg-white ring-mist-200'}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold">{d.label}</span>
                    <Toggle label={`${d.label} available`} checked={day.on} onChange={(on) => setDay(d.id, { on })} />
                  </div>
                  {day.on && (
                    <div className="mt-3 flex items-center gap-2">
                      <TimeInput label={`${d.label} from`} value={day.start} onChange={(start) => setDay(d.id, { start })} bad={bad} />
                      <span className="text-sm text-mist-500">to</span>
                      <TimeInput label={`${d.label} until`} value={day.end} onChange={(end) => setDay(d.id, { end })} bad={bad} />
                    </div>
                  )}
                  {bad && <p className="mt-2 text-xs font-medium text-red-600">End time must be after start time (overnight slots aren’t supported yet).</p>}
                </li>
              )
            })}
          </ul>
        )}
        {editing && !DAYS.some((d) => editing[d.id].on) && <p className="mt-3 text-sm font-medium text-red-600">Turn on at least one day.</p>}
      </Modal>
    </div>
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-gradient-to-r from-brand-400 to-brand-600' : 'bg-mist-200'}`}
    >
      <span className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition ${checked ? 'translate-x-5' : ''}`} />
    </button>
  )
}

function TimeInput({ value, onChange, label, bad }) {
  return (
    <input
      type="time"
      value={value}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      className={`min-w-0 flex-1 rounded-xl bg-white px-3 py-2 text-sm font-semibold ring-1 outline-none focus:ring-2 ${bad ? 'ring-red-400 focus:ring-red-500' : 'ring-brand-200 focus:ring-brand-500'}`}
    />
  )
}
