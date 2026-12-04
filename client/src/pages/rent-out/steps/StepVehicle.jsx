import { ChoiceCards, Note, QuestionFlow, YesNo } from '../../../components/rent-out/ui.jsx'
import SizeGuide from '../../../components/rent-out/SizeGuide.jsx'
import VehicleSketch from '../../../components/rent-out/VehicleSketch.jsx'
import { VEHICLE_SIZES } from '../../../lib/listingOptions.js'

// Size cards: name and example vehicles, with a sketch on the right.
const SIZE_OPTIONS = VEHICLE_SIZES.map(({ id, label, hint }) => ({ id, label, hint }))

export default function StepVehicle({ draft, update }) {
  const many = (draft.count ?? 1) > 1
  const size = VEHICLE_SIZES.find((v) => v.id === draft.vehicleSize)

  return (
    <QuestionFlow
      questions={[
        {
          id: 'sameSize',
          show: many,
          title: `Are all ${draft.count} spaces the same size?`,
          valid: draft.sameSize != null,
          body: <YesNo label="Same size" value={draft.sameSize} onChange={(sameSize) => update({ sameSize })} />,
        },
        {
          id: 'vehicleSize',
          title: 'What’s the largest vehicle your space fits?',
          info: <SizeGuide value={draft.vehicleSize} onChoose={(vehicleSize) => update({ vehicleSize })} />,
          subtitle:
            many && draft.sameSize === false
              ? 'Your spaces are different sizes, so pick a size that fits in every one of them.'
              : 'Drivers with this size or smaller can book it.',
          valid: !!size,
          body: (
            <ChoiceCards
              label="Vehicle size"
              options={SIZE_OPTIONS}
              trailing={(o) => <VehicleSketch size={o.id} className="mr-7 h-11 w-24 shrink-0 sm:h-14 sm:w-32" />}
              value={draft.vehicleSize}
              onChange={(vehicleSize) => update({ vehicleSize })}
            />
          ),
        },
        {
          id: 'covered',
          title: 'Is the space covered?',
          subtitle: 'Covered spots stay cool in summer and dry in the monsoon.',
          valid: draft.covered != null,
          body: (
            <YesNo
              label="Covered"
              value={draft.covered}
              onChange={(covered) => update({ covered })}
              yes="Covered"
              no="Open"
            />
          ),
        },
        {
          id: 'wellLit',
          title: 'Is the space well lit at night?',
          subtitle: 'Good lighting helps drivers feel safe when they come back late.',
          valid: draft.wellLit != null,
          body: <YesNo label="Well lit" value={draft.wellLit} onChange={(wellLit) => update({ wellLit })} />,
        },
        {
          id: 'cctv',
          title: 'Is the space covered by CCTV?',
          subtitle: 'Only say yes if a working camera can see the space.',
          valid: draft.cctv != null,
          body: <YesNo label="CCTV" value={draft.cctv} onChange={(cctv) => update({ cctv })} />,
        },
        {
          id: 'evCharger',
          title: 'Do you have an electric vehicle (EV) charger?',
          valid: draft.evCharger != null,
          body: <YesNo label="EV charger" value={draft.evCharger} onChange={(evCharger) => update({ evCharger, evShare: evCharger ? draft.evShare : null })} />,
        },
        {
          id: 'evShare',
          show: draft.evCharger === true,
          title: 'Do you want to share your EV charger with drivers?',
          valid: draft.evShare != null,
          body: (
            <>
              <YesNo label="Share EV charger" value={draft.evShare} onChange={(evShare) => update({ evShare })} />
              <div className="mt-4">
                <Note>EV drivers search specifically for chargers, so shared chargers usually get booked more.</Note>
              </div>
            </>
          ),
        },
      ]}
    />
  )
}
