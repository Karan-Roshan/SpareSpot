import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { Otp, User } from '../models/index.js'

export const OTP_TTL_SECONDS = 5 * 60
export const OTP_RESEND_SECONDS = 30
export const OTP_MAX_ATTEMPTS = 5
const TOKEN_TTL = '30d'

export class AuthError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const secret = () => {
  const s = process.env.JWT_SECRET
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters')
  return s
}

const hashCode = (key, code) => createHmac('sha256', secret()).update(`${key}:${code}`).digest('hex')
export const toPhone = (mobile) => `+91${mobile}`
/** The login a code belongs to: "email:you@example.com", or "+91…" for mobile login. */
export const loginKey = ({ email, mobile }) => (email ? `email:${email.trim().toLowerCase()}` : toPhone(mobile))

/**
 * Creates a fresh 6-digit login code for an email (or mobile number).
 * Returns the code so the caller can send it (or, in development, show it).
 */
export async function issueOtp(login) {
  const key = loginKey(login)
  const existing = await Otp.findOne({ key })
  const wait = existing ? OTP_RESEND_SECONDS - (Date.now() - existing.sentAt.getTime()) / 1000 : 0
  if (wait > 0) throw new AuthError(`Please wait ${Math.ceil(wait)} seconds before asking for a new code`, 429)

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  await Otp.findOneAndUpdate(
    { key },
    { codeHash: hashCode(key, code), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000) },
    { upsert: true },
  )
  return code
}

/** Throws unless `code` is the current code for this login; a correct code is used up. */
async function useOtp(key, code) {
  const otp = await Otp.findOne({ key })
  if (!otp || otp.expiresAt < new Date()) throw new AuthError('This code has expired or was already used. Ask for a new one.', 400)
  if (otp.attempts >= OTP_MAX_ATTEMPTS) throw new AuthError('Too many wrong tries. Ask for a new code.', 429)

  const expected = Buffer.from(otp.codeHash, 'hex')
  const given = Buffer.from(hashCode(key, code), 'hex')
  if (!timingSafeEqual(expected, given)) {
    await Otp.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } })
    const left = OTP_MAX_ATTEMPTS - otp.attempts - 1
    throw new AuthError(
      left > 0 ? `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask for a new code.',
      left > 0 ? 400 : 429,
    )
  }
  await Otp.deleteOne({ _id: otp._id })
}

/** Is there already an account for this email? */
export const emailExists = async (email) => !!(await User.exists({ email: email.trim().toLowerCase() }))

/**
 * Checks a login code. On success returns the user (created on first login), a signed token and
 * isNew: true for a brand-new account, which still needs a name and mobile number.
 */
export async function verifyOtp(login, code) {
  const key = loginKey(login)
  await useOtp(key, code)
  const filter = login.email ? { email: login.email.trim().toLowerCase() } : { phone: toPhone(login.mobile) }
  const existing = await User.findOne(filter)
  const user = existing ?? (await User.create(filter))
  return { user, token: signToken(user), isNew: !existing }
}

export const signToken = (user) => jwt.sign({ sub: String(user._id) }, secret(), { expiresIn: TOKEN_TTL })
export const readToken = (token) => jwt.verify(token, secret()).sub
