import { api } from './api.js'

// "Rent out my space" storage on the server (MongoDB).
export const fetchDraft = () => api('/listings/draft').then((r) => r.draft)
export const saveDraft = (data) => api('/listings/draft', { method: 'PUT', body: { data } })
/**
 * Last-chance save when the page is closing. Browsers only allow small keepalive
 * requests (about 64 KB), so drafts with photos fall back to the regular autosave.
 */
export function saveDraftOnExit(data) {
  const body = { data }
  if (JSON.stringify(body).length > 60_000) return
  api('/listings/draft', { method: 'PUT', body, keepalive: true }).catch(() => {})
}
export const deleteDraft = () => api('/listings/draft', { method: 'DELETE' })
export const fetchMyListings = () => api('/listings/mine').then((r) => r.listings)
export const submitListing = (listing) => api('/listings', { method: 'POST', body: listing }).then((r) => r.listing)
