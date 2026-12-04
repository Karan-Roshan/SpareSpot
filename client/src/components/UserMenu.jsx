import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { accountMenu } from '../lib/accountMenu.js'
import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'

export default function UserMenu({ onLogout }) {
  const { user } = useAuth()
  const location = useLocation()
  // Remember which page the menu was opened on, so it closes itself on navigation.
  const [openOn, setOpenOn] = useState(null)
  const open = openOn === location.key
  const setOpen = (v) => setOpenOn((typeof v === 'function' ? v(open) : v) ? location.key : null)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => !ref.current?.contains(e.target) && setOpenOn(null)
    const onKey = (e) => e.key === 'Escape' && setOpenOn(null)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full bg-white/70 py-1 pr-2 pl-1 ring-1 ring-brand-100 transition hover:bg-white hover:ring-brand-300"
      >
        <Avatar user={user} className="size-8 text-xs ring-2 ring-brand-200" />
        <span className="hidden max-w-32 truncate text-sm font-semibold sm:inline">{user.fullName?.split(' ')[0] || 'Account'}</span>
        <Icon name="chevron" className={`size-4 text-mist-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl bg-white/95 p-2 shadow-2xl ring-1 shadow-brand-900/15 ring-brand-100 backdrop-blur-xl">
          <div className="-m-2 mb-1 flex items-center gap-3 bg-gradient-to-br from-brand-500 to-brand-800 px-5 pt-4 pb-4 text-white">
            <Avatar user={user} className="size-10 text-sm ring-2 ring-white/50" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.fullName || 'Complete your profile'}</p>
              <p className="font-body truncate text-xs text-brand-100">{user.email || `+91 ${user.mobile}`}</p>
            </div>
          </div>
          <div className="py-1">
            {accountMenu.map((item) => (
              <Link key={item.to} role="menuitem" to={item.to} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-mist-700 hover:bg-brand-50 hover:text-brand-800">
                <Icon name={item.icon} className="size-4.5 text-brand-500" />
                {item.label}
              </Link>
            ))}
          </div>
          <button role="menuitem" onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50">
            <Icon name="logout" className="size-4.5" />
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
