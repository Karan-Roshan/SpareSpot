// One-off: updates the database indexes for logging in by email (run once per database).
//
//   npm run migrate:email-login
//
// • users: the mobile number is no longer required (new accounts add it after verifying their email),
//   so its unique index becomes "unique when set"; email gets the same kind of unique index.
// • otps: login codes are now stored per login ("email:…") instead of per phone.
// Only indexes change; no user data is modified. Pending login codes (5-minute lifetime) are cleared.
import 'dotenv/config'
import mongoose from 'mongoose'
import { Otp, User } from '../src/models/index.js'

await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB || 'sparespot', serverSelectionTimeoutMS: 10000 })
try {
  const cleared = await Otp.deleteMany({ key: { $exists: false } })
  const otpDropped = await Otp.syncIndexes()
  const userDropped = await User.syncIndexes()
  const show = async (model) => (await model.collection.indexes()).map((i) => `${i.name}${i.unique ? ' (unique' + (i.partialFilterExpression ? ' when set' : '') + ')' : ''}`).join(', ')
  console.log(`Cleared ${cleared.deletedCount} old pending login code(s).`)
  console.log(`otps:  dropped [${otpDropped.join(', ')}] → ${await show(Otp)}`)
  console.log(`users: dropped [${userDropped.join(', ')}] → ${await show(User)}`)
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
