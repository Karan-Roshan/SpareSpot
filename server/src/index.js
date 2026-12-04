import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'

const PORT = process.env.PORT || 5000
const { MONGODB_URI } = process.env

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env (see .env.example).')
  process.exit(1)
}

/** Connects to MongoDB, retrying every 10 seconds if it fails (e.g. a brief network or DNS timeout). */
async function connectWithRetry() {
  try {
    // Always use the project's own database inside the cluster, whatever (if any) database the URI names.
    await mongoose.connect(MONGODB_URI, { dbName: process.env.MONGODB_DB || 'sparespot', serverSelectionTimeoutMS: 10000 })
    const { setName } = await mongoose.connection.db.admin().command({ hello: 1 })
    console.log(`Connected to MongoDB database "${mongoose.connection.name}"${setName ? ` (replica set ${setName})` : ''}`)
    if (!setName) {
      console.warn('Note: this MongoDB is not a replica set, so creating bookings (which use transactions) will fail. Users, profiles and listings work fine.')
    }
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${MONGODB_URI.replace(/\/\/[^@]*@/, '//***@')}: ${err.message}. Retrying in 10 seconds…`)
    await mongoose.disconnect().catch(() => {})
    setTimeout(connectWithRetry, 10_000)
  }
}

if (MONGODB_URI) await connectWithRetry()
else console.warn('MONGODB_URI is not set — starting without a database. Only /api/health will work.')

createApp().listen(PORT, () => console.log(`SpareSpot API on http://localhost:${PORT}`))
