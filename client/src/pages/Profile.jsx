import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import Avatar from '../components/Avatar.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useAuth } from '../context/useAuth.js'
import { MAX_PHOTO_BYTES, PHOTO_TYPES, toSquareDataUrl } from '../lib/image.js'

const profileSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').min(2, 'Enter your full name').max(80, 'Name is too long'),
  mobile: z
    .string()
    .trim()
    .min(1, 'Mobile number is required')
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email address')),
})

const toForm = (user) => ({
  fullName: user?.fullName ?? '',
  mobile: user?.mobile ?? '',
  email: user?.email ?? '',
})

export default function Profile() {
  const { user, updateProfile } = useAuth()
  const [photo, setPhoto] = useState(user?.photo ?? '')
  const [photoError, setPhotoError] = useState('')
  const [status, setStatus] = useState(null) // { type: 'success' | 'error', text }
  // Details are locked until the user clicks Edit. A brand-new profile with no
  // name or email yet starts unlocked so there's something to fill in.
  const [editing, setEditing] = useState(() => !user?.fullName || !user?.email)
  const fileRef = useRef(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: toForm(user), mode: 'onTouched' })

  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setStatus(null), 4000)
    return () => clearTimeout(t)
  }, [status])

  const photoChanged = photo !== (user?.photo ?? '')

  const onPickPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow picking the same file again
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return setPhotoError('Use a JPG, PNG or WebP image')
    if (file.size > MAX_PHOTO_BYTES) return setPhotoError('Photo must be 5 MB or smaller')
    try {
      setPhoto(await toSquareDataUrl(file))
      setPhotoError('')
    } catch (err) {
      setPhotoError(err.message)
    }
  }

  const onSubmit = async (values) => {
    // The mobile number is the login and isn't sent; changing it needs a fresh OTP.
    const { mobile: _mobile, ...profile } = values
    try {
      await updateProfile({ ...profile, photo })
      reset(values)
      setEditing(false)
      setStatus({ type: 'success', text: 'Profile saved' })
    } catch (err) {
      setStatus({ type: 'error', text: err.message })
    }
  }

  const onCancel = () => {
    reset(toForm(user))
    setPhoto(user?.photo ?? '')
    setPhotoError('')
    setEditing(false)
  }

  // Example text helps while typing; when locked, an empty field just says so.
  const ph = (example) => (editing ? example : 'Not added')

  const startEditing = () => {
    setStatus(null)
    setEditing(true)
  }

  const canSave = (isDirty || photoChanged) && !isSubmitting

  return (
    <section className="space-y-6">
      <PageHeader icon="user" title="Profile">
        {editing ? (
          // On phones these sit in a bar at the bottom of the screen instead (below).
          <div className="hidden items-center gap-2 sm:flex">
            <EditActions onCancel={onCancel} canSave={canSave} />
          </div>
        ) : (
          <button
            type="button"
            onClick={startEditing}
            aria-label="Edit profile"
            className="btn-primary inline-flex items-center gap-2 rounded-xl p-2.5 text-sm font-bold sm:px-4"
          >
            <Icon name="pencil" className="size-5 sm:size-4" />
            <span className="hidden sm:inline">Edit profile</span>
          </button>
        )}
      </PageHeader>

      {status && (
        <p
          role="status"
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
            status.type === 'success' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-red-50 text-red-700 ring-1 ring-red-200'
          }`}
        >
          <Icon name={status.type === 'success' ? 'checkCircle' : 'alert'} className="size-5 shrink-0" />
          {status.text}
        </p>
      )}

      <form id="profile-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {/* A disabled fieldset locks every input inside it in one go. */}
        <fieldset disabled={!editing} className="grid min-w-0 gap-6 xl:grid-cols-[320px_1fr] xl:items-start">
          {/* Profile picture: cover card */}
          <div className="card overflow-hidden xl:sticky xl:top-24">
            <div className="relative h-28 bg-gradient-to-br from-brand-400 via-brand-600 to-brand-900">
              <div className="absolute -top-10 -right-6 size-32 rounded-full bg-brand-200/30 blur-2xl" />
              <div className="absolute -bottom-12 left-6 size-28 rounded-full bg-accent-300/30 blur-2xl" />
            </div>
            <div className="-mt-14 flex flex-col items-center px-5 pb-6 text-center">
              <div className="relative">
                <div className="rounded-full bg-gradient-to-br from-brand-200 via-white to-accent-300 p-1 shadow-xl shadow-brand-900/20">
                  <Avatar user={{ ...user, photo }} className="size-28 border-4 border-white text-3xl" />
                </div>
                {editing && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="btn-primary absolute right-1 bottom-1 grid size-9 place-items-center rounded-full ring-4 ring-white"
                    aria-label="Change profile picture"
                  >
                    <Icon name="camera" className="size-4" />
                  </button>
                )}
              </div>
              <p className="mt-3 text-lg font-extrabold">{user.fullName || 'Your name'}</p>

              {editing && (
                <>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="rounded-xl bg-brand-50 px-4 py-2 text-sm font-bold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100"
                    >
                      {photo ? 'Change photo' : 'Upload photo'}
                    </button>
                    {photo && (
                      <button type="button" onClick={() => setPhoto('')} className="rounded-xl px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50">
                        Remove
                      </button>
                    )}
                  </div>
                  {photoError && <p className="mt-1 text-sm text-red-600">{photoError}</p>}
                </>
              )}
              <input ref={fileRef} type="file" accept={PHOTO_TYPES.join(',')} onChange={onPickPhoto} className="hidden" />
            </div>
          </div>

          <div className="space-y-6">
            {/* Personal & contact details */}
            <Card title="Personal & contact details" icon="user" tone="from-brand-300 to-brand-600">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name" required error={errors.fullName} className="sm:col-span-2">
                  <div className={fieldClass(errors.fullName)}>
                    <input {...register('fullName')} autoComplete="name" placeholder={ph('e.g. Priya Sharma')} className={inputClass} />
                  </div>
                </Field>
                <Field label="Mobile number" required error={errors.mobile} hint={editing ? 'This is your login, so it can’t be changed here.' : null}>
                  <div className={`flex ${fieldClass(errors.mobile)}`}>
                    <span className="grid place-items-center border-r border-mist-200 pl-3.5 pr-3 font-semibold text-brand-700">+91</span>
                    <input {...register('mobile')} readOnly disabled inputMode="numeric" autoComplete="tel-national" className={inputClass} />
                  </div>
                </Field>
                <Field label="Email" required error={errors.email}>
                  <div className={fieldClass(errors.email)}>
                    <input {...register('email')} type="email" autoComplete="email" placeholder={ph('you@example.com')} className={inputClass} />
                  </div>
                </Field>
              </div>
            </Card>
          </div>
        </fieldset>

        {/* Phones: Cancel and Save come after the details, in the middle of the screen */}
        {editing && (
          <div className="mt-6 flex justify-center gap-3 sm:hidden">
            <EditActions onCancel={onCancel} canSave={canSave} />
          </div>
        )}
      </form>
    </section>
  )
}

function Card({ title, subtitle, icon, tone, children }) {
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md ${tone}`}>
          <Icon name={icon} className="size-5" />
        </span>
        <div>
          <h2 className="font-bold">{title}</h2>
          {subtitle && <p className="font-body text-sm text-mist-500">{subtitle}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  )
}

function Field({ label, required, error, hint, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-semibold text-mist-700">
        {label}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </span>
      <div className="mt-1.5">{children}</div>
      {error && <p className="mt-1.5 text-sm font-medium text-red-600">{error.message}</p>}
      {hint && !error && <p className="font-body mt-1.5 text-xs text-mist-500">{hint}</p>}
    </label>
  )
}

// The `field` utility (index.css) draws the tinted border and focus glow; errors switch it to red.
const fieldClass = (error) => `field ${error ? 'bg-red-50/60 !shadow-[inset_0_0_0_1.5px_var(--color-red-500)]' : ''}`
const inputClass =
  'w-full bg-transparent px-3.5 py-2.5 outline-none placeholder:text-mist-400 disabled:cursor-default disabled:text-ink disabled:opacity-100 disabled:[-webkit-text-fill-color:var(--color-ink)] disabled:placeholder:[-webkit-text-fill-color:var(--color-mist-400)] disabled:placeholder:italic'

/** Cancel and Save changes. They live outside the <form>, so Save points at it with form="profile-form". */
function EditActions({ onCancel, canSave }) {
  return (
    <>
      <button
        type="button"
        onClick={onCancel}
        className={`rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-mist-700 ring-1 ring-mist-200 hover:bg-mist-50`}
      >
        Cancel
      </button>
      <button
        type="submit"
        form="profile-form"
        disabled={!canSave}
        className={`btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none`}
      >
        <Icon name="check" className="size-4" /> Save changes
      </button>
    </>
  )
}
