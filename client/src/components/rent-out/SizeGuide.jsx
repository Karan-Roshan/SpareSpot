import { useState } from 'react'
import { VEHICLE_SIZES } from '../../lib/listingOptions.js'
import Icon from '../Icon.jsx'
import { Modal } from './ui.jsx'
import VehicleTopView from './VehicleTopView.jsx'

/**
 * ⓘ button that opens a guide to vehicle sizes: one tab per size, each with a top-down sketch,
 * the width and length of space it needs, and example vehicles. "Choose" picks that size.
 */
export default function SizeGuide({ value, onChoose }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState(value ?? 'hatchback')
  const size = VEHICLE_SIZES.find((v) => v.id === tab) ?? VEHICLE_SIZES[1]

  const show = () => {
    setTab(value ?? 'hatchback')
    setOpen(true)
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label="Vehicle size guide"
        title="Vehicle size guide"
        className="ml-2 inline-grid size-7 translate-y-[-2px] place-items-center rounded-full bg-brand-50 align-middle text-brand-600 ring-1 ring-brand-200 transition hover:bg-brand-100 hover:text-brand-800"
      >
        <Icon name="info" className="size-4.5" />
      </button>

      <Modal
        open={open}
        title="What size vehicle can your space fit?"
        onClose={() => setOpen(false)}
        footer={
          <button
            type="button"
            onClick={() => {
              onChoose(size.id)
              setOpen(false)
            }}
            className="btn-primary mx-auto block w-full max-w-xs rounded-xl py-2 text-base font-bold"
          >
            {value === size.id ? `${size.label} is selected` : `Choose ${size.label}`}
          </button>
        }
      >
        <div className="font-body space-y-2 text-sm text-mist-600">
          <p>Pick the largest vehicle that fits, so drivers arrive at a space that suits them.</p>
          <p>Leave enough room for people to open the doors and get in and out comfortably.</p>
        </div>

        <div role="tablist" aria-label="Vehicle sizes" className="mt-5 grid grid-cols-5 border-b border-mist-200">
          {VEHICLE_SIZES.map((v) => {
            const active = v.id === tab
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(v.id)}
                className={`relative px-1 pb-2.5 text-sm transition ${active ? 'font-extrabold text-ink' : 'font-semibold text-mist-400 hover:text-brand-700'}`}
              >
                {v.tab}
                <span className={`absolute inset-x-1 -bottom-px h-1 rounded-full transition ${active ? 'bg-brand-500' : 'bg-transparent'}`} />
              </button>
            )
          })}
        </div>

        <div role="tabpanel" aria-label={size.label} className="pt-2">
          <VehicleTopView key={size.id} size={size} className="mx-auto block h-[22rem] w-full max-w-[18rem] sm:h-[24rem] sm:max-w-[19.5rem] animate-[fadeUp_.25s_ease-out]" />
          <div className="mt-1 rounded-2xl bg-brand-50/70 p-3 text-center ring-1 ring-brand-100">
            <p className="font-extrabold text-ink">{size.label}</p>
            <p className="font-body text-sm text-mist-600">
              Needs about {size.space.width} m × {size.space.length} m
            </p>
          </div>
        </div>
      </Modal>
    </>
  )
}
