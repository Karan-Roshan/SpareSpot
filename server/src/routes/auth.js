import { Router } from 'express'
import { z } from 'zod'
import { OTP_TTL_SECONDS, emailExists, issueOtp, verifyOtp } from '../services/auth.js'

const router = Router()
const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'))
const mobile = z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
const code = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code')

// The website logs in by email. Logging in by mobile still works through the API (used by scripts).
const login = z.union([z.object({ email }), z.object({ mobile })], { error: 'Enter a valid email address' })
// Log in and Sign up are separate pages: log in needs an existing account, sign up a new email.
const purpose = z.object({ purpose: z.enum(['login', 'signup']).optional() })

// POST /api/auth/send-otp { email, purpose? } (or { mobile })
// → { sent, isNew, expiresIn, devCode? }. isNew: no account has this email yet, so verifying will create one.
// purpose 'login' refuses an unknown email (404); 'signup' refuses one that already has an account (409).
router.post('/send-otp', async (req, res, next) => {
  try {
    const parsed = login.safeParse(req.body ?? {})
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })

    const deliveryReady = false // TODO: send by email (and SMS for mobile) and flip this on
    if (!deliveryReady && process.env.NODE_ENV === 'production') {
      return res.status(503).json({ error: 'Login codes can’t be sent yet' })
    }
    const isNew = parsed.data.email ? !(await emailExists(parsed.data.email)) : undefined
    const asked = purpose.safeParse(req.body ?? {})
    if (!asked.success) return res.status(400).json({ error: 'purpose must be login or signup' })
    const want = asked.data.purpose
    if (want === 'login' && isNew === true) {
      return res.status(404).json({ error: 'No account uses this email yet.', field: 'email', code: 'NO_ACCOUNT' })
    }
    if (want === 'signup' && isNew === false) {
      return res.status(409).json({ error: 'An account already uses this email.', field: 'email', code: 'ACCOUNT_EXISTS' })
    }
    const otp = await issueOtp(parsed.data)
    // Until email/SMS is wired up, development builds get the code back so it can be shown on screen.
    res.json({ sent: true, isNew, expiresIn: OTP_TTL_SECONDS, ...(deliveryReady ? {} : { devCode: otp }) })
  } catch (err) {
    next(err)
  }
})

// POST /api/auth/verify-otp { email, code } (or { mobile, code })
// → { token, user, isNew }. A new account still needs its full name and mobile (POST /api/users/me/complete).
router.post('/verify-otp', async (req, res, next) => {
  try {
    const parsed = z.intersection(login, z.object({ code })).safeParse(req.body ?? {})
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })
    const { code: given, ...who } = parsed.data
    const { user, token, isNew } = await verifyOtp(who, given)
    res.json({ token, user: user.toClient(), isNew })
  } catch (err) {
    next(err)
  }
})

export default router
