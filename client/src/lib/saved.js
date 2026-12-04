import { useEffect, useSyncExternalStore } from 'react'
import { api } from './api.js'
import { readJson, writeJson } from './storage.js'

// Saved spaces ("Saved" favourites), kept on the server in the user's account.
// One shared store, so every save button on the page agrees and updates at once.
// Sample spaces (local development only) aren't in the database, so they're saved on this device instead.

const SAMPLES_KEY = 'sparespot.savedSamples'
const readSamples = () => readJson(SAMPLES_KEY, []) ?? []

let state = { status: 'idle', spots: [] } // idle | loading | ready | error
const listeners = new Set()
const set = (next) => {
  state = next
  for (const l of listeners) l()
}
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function loadSaved({ force = false } = {}) {
  if (!force && (state.status === 'loading' || state.status === 'ready')) return
  set({ ...state, status: 'loading' })
  api('/users/me/saved')
    .then((r) => set({ status: 'ready', spots: [...readSamples(), ...r.spots] }))
    .catch((err) => set({ status: 'error', spots: state.spots, message: err.message }))
}

/** Forget everything (on logout), so the next account starts fresh. */
export function resetSaved() {
  writeJson(SAMPLES_KEY, null)
  set({ status: 'idle', spots: [] })
}

/** Save or unsave a space. Updates at once and puts it back if the server says no. */
export async function toggleSaved(spot) {
  const id = spot.id
  const was = state.spots.some((s) => s.id === id)
  const before = state.spots
  set({ ...state, spots: was ? before.filter((s) => s.id !== id) : [spot, ...before] })
  if (spot.sample) {
    const samples = readSamples()
    writeJson(SAMPLES_KEY, was ? samples.filter((s) => s.id !== id) : [spot, ...samples])
    return
  }
  try {
    await api(`/users/me/saved/${id}`, { method: was ? 'DELETE' : 'PUT' })
  } catch (err) {
    set({ ...state, spots: before })
    throw err
  }
}

/** { spots, status, isSaved(id) } — loads the list the first time it's used. */
export function useSaved() {
  const snap = useSyncExternalStore(subscribe, () => state)
  useEffect(() => loadSaved(), [])
  return { ...snap, isSaved: (id) => snap.spots.some((s) => s.id === id) }
}
