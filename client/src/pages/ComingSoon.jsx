import { useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'

export default function ComingSoon({ title, note, icon = 'parking' }) {
  const navigate = useNavigate()
  // Go one step back. If the page was opened directly (no earlier page in this tab), go home instead.
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))
  return (
    <section className="space-y-6">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-50"
      >
        <Icon name="back" className="size-4" /> Back
      </button>
      <PageHeader icon={icon} title={title} />
      <div className="card relative overflow-hidden px-6 py-16 text-center">
        <div className="pointer-events-none absolute -top-20 left-1/2 size-64 -translate-x-1/2 rounded-full bg-accent-300/30 blur-3xl" />
        <span className="relative mx-auto grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-accent-300 to-accent-500 text-brand-950 shadow-lg shadow-accent-500/30">
          <Icon name={icon} className="size-8" />
        </span>
        <p className="relative mt-5 inline-block rounded-full bg-accent-100 px-3 py-1 text-xs font-bold tracking-wide text-accent-800 uppercase">Coming soon</p>
        {note && <p className="font-body relative mx-auto mt-3 max-w-md text-mist-600">{note}</p>}
      </div>
    </section>
  )
}
