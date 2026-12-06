import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { accountMenu } from '../lib/accountMenu.js'
import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import SupportChat from './SupportChat.jsx'
import UserMenu from './UserMenu.jsx'

const sideItem = ({ isActive }) =>
  `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
    isActive
      ? 'bg-white/12 text-white shadow-inner ring-1 ring-white/15'
      : 'text-brand-100/75 hover:bg-white/6 hover:text-white'
  }`

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // The menu remembers which page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState(null)
  const open = openOn === location.key
  // The Find parking map uses the whole window; other pages keep a readable width.
  const fullWidth = ['/search', '/analytics/map'].includes(location.pathname)
  const closeBtn = useRef(null)
  const menuBtn = useRef(null)

  const onLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }
  const close = () => {
    setOpenOn(null)
    menuBtn.current?.focus()
  }

  // While open: Esc closes it, the page behind does not scroll, and focus moves into the menu.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtn.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [open])

  return (
    // overflow-x-clip: full-bleed bands (home reviews) span the screen without a sideways scroll.
    <div className="min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-brand-100/70 bg-white/60 px-4 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          <button
            ref={menuBtn}
            type="button"
            onClick={() => setOpenOn(location.key)}
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="main-menu"
            className="grid size-10 place-items-center rounded-xl text-brand-800 ring-1 ring-brand-100 transition hover:bg-brand-50 hover:ring-brand-300"
          >
            <Icon name="menu" className="size-6" />
          </button>
          {/* Name only on phones; the icon shows from tablet size up (the menu keeps its full logo) */}
          <Logo markClassName="hidden size-9 sm:block" />
        </div>
        <UserMenu onLogout={onLogout} />
      </header>

      <main className={`mx-auto px-4 py-6 pb-12 sm:px-6 lg:px-8 lg:py-8 ${fullWidth ? 'max-w-none' : 'max-w-6xl'}`}>
        <Outlet />
      </main>

      {/* AI support assistant (bottom-right on every signed-in page) */}
      <SupportChat key={user?.id ?? user?._id ?? 'me'} userId={user?.id ?? user?._id} />

      {/* Slide-out menu, the same on every screen size */}
      <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
        <div
          onClick={close}
          className={`absolute inset-0 bg-brand-950/40 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        />
        <aside
          id="main-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          inert={!open}
          className={`absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col overflow-y-auto bg-gradient-to-b from-brand-800 via-brand-900 to-brand-950 px-4 py-5 text-white shadow-2xl transition-transform duration-300 ease-out ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* soft glows */}
          <div className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-brand-400/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-accent-400/10 blur-3xl" />

          <div className="relative flex items-center justify-between px-2">
            <Logo light />
            <button
              ref={closeBtn}
              type="button"
              onClick={close}
              aria-label="Close menu"
              className="grid size-9 place-items-center rounded-xl text-brand-100 ring-1 ring-white/15 hover:bg-white/10 hover:text-white"
            >
              <Icon name="close" className="size-5" />
            </button>
          </div>

          <p className="relative mt-8 px-3 text-[11px] font-bold tracking-[0.14em] text-brand-200/60 uppercase">Menu</p>
          <nav aria-label="Main" className="relative mt-3 flex-1">
            <ul className="space-y-1">
              {accountMenu.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} className={sideItem}>
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute top-2 bottom-2 -left-4 w-1 rounded-r-full bg-brand-300 shadow-[0_0_12px] shadow-brand-300" />}
                        <span className={`grid size-8 place-items-center rounded-lg transition ${isActive ? 'bg-gradient-to-br from-brand-300 to-brand-500 text-brand-950' : 'bg-white/5 text-brand-200 group-hover:bg-white/10'}`}>
                          <Icon name={item.icon} className="size-4.5" />
                        </span>
                        {item.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Profile, with Log out on the right of the same box */}
          <div className="relative mt-6 flex items-center gap-2 rounded-2xl bg-white/6 p-2 ring-1 ring-white/10">
            <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-white/6">
              <Avatar user={user} className="size-10 shrink-0 text-sm ring-2 ring-brand-300/60" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.fullName || 'Complete your profile'}</p>
                <p className="font-body truncate text-xs text-brand-200/70">{user.email || `+91 ${user.mobile}`}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="grid size-10 shrink-0 place-items-center rounded-xl text-red-400 transition hover:bg-white/10 hover:text-red-300"
            >
              <Icon name="logout" className="size-5" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
