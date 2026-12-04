import { createContext } from 'react'

/**
 * The wizard provides (as a ref) the time its current step was opened. Questions that
 * appear later than that — because the user just answered the one above — scroll into
 * view so they never hide behind the sticky Continue bar.
 */
export const StepOpenedAt = createContext({ current: 0 })
