import { useState } from 'react'
import { toggleSaved, useSaved } from '../lib/saved.js'
import Icon from './Icon.jsx'

/**
 * Bookmark that saves a space to the user's "Saved" list. Sample spaces (dev only) are saved on this device.
 * `variant`: 'overlay' (round white button on a picture) or 'plain'.
 */
export default function SaveButton({ spot, variant = 'overlay', className = '' }) {
  const { isSaved } = useSaved()
  const [pop, setPop] = useState(false)
  const [error, setError] = useState('')
  const saved = isSaved(spot.id)

  const onClick = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setError('')
    if (!saved) {
      setPop(true)
      setTimeout(() => setPop(false), 350)
    }
    toggleSaved(spot).catch((err) => setError(err.message))
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${spot.title} from Saved` : `Save ${spot.title}`}
      title={error || (saved ? 'Saved · tap to remove' : 'Save')}
      className={`grid place-items-center rounded-full transition active:scale-90 ${
        variant === 'overlay'
          ? 'size-7 bg-white/95 shadow-md ring-1 ring-black/5 backdrop-blur hover:bg-white'
          : 'size-9 bg-white ring-1 ring-brand-100 hover:bg-brand-50'
      } ${className}`}
    >
      <Icon
        name="bookmark"
        className={`size-3.5 transition-transform ${pop ? 'scale-125' : ''} ${saved ? 'text-brand-600' : error ? 'text-red-600' : 'text-mist-500'}`}
      />
    </button>
  )
}
