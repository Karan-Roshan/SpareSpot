const initials = (name) =>
  (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

export default function Avatar({ user, className = 'size-9 text-sm' }) {
  if (user?.photo) {
    return <img src={user.photo} alt="" className={`${className} shrink-0 rounded-full object-cover`} />
  }
  return (
    <span className={`${className} grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-100 to-brand-200 font-bold text-brand-800`}>
      {initials(user?.fullName) || (
        <svg className="size-1/2" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-5 0-9 2.5-9 6v2h18v-2c0-3.5-4-6-9-6Z" />
        </svg>
      )}
    </span>
  )
}
