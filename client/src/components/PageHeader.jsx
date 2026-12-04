import Icon from './Icon.jsx'

export default function PageHeader({ icon, title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-300 via-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/30">
          <Icon name={icon} className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="font-body mt-0.5 text-sm text-mist-600 sm:text-base">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}
