import cors from 'cors'
import express from 'express'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import aiRouter from './routes/ai.js'
import authRouter from './routes/auth.js'
import bookingsRouter from './routes/bookings.js'
import listingsRouter from './routes/listings.js'
import spotsRouter from './routes/spots.js'
import usersRouter from './routes/users.js'

export function createApp() {
  const app = express()
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
  // Listings carry photos, so they get a bigger body limit than everything else.
  app.use('/api/listings', express.json({ limit: '10mb' }))
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
  })

  // Everything else needs the database.
  app.use('/api', (req, res, next) => {
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: 'The database is not connected' })
    next()
  })
  app.use('/api/auth', authRouter)
  app.use('/api/users', usersRouter)
  app.use('/api/listings', listingsRouter)
  app.use('/api/spots', spotsRouter)
  app.use('/api/bookings', bookingsRouter)
  app.use('/api/ai', aiRouter) // AI features: natural-language search and smart pricing

  // In production the server also serves the built website (client/dist), so the site and the API share one URL.
  const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url))
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist))
    // Any other page (e.g. /find-parking) is a React route: send index.html and let the browser router handle it.
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
      res.sendFile('index.html', { root: clientDist })
    })
  }

  app.use((req, res) => res.status(404).json({ error: 'Not found' }))

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That’s too much data in one go — try fewer or smaller photos' })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' })
    if (err instanceof mongoose.Error.CastError) return res.status(400).json({ error: `Invalid ${err.path}` })
    if (err instanceof mongoose.Error.ValidationError) return res.status(400).json({ error: err.message })
    const status = err.status || 500
    if (status >= 500 && !err.expose) console.error(err)
    // Errors marked `expose` (e.g. AI errors) carry a message written for users, so it is shown even for 5xx.
    res.status(status).json({ error: status >= 500 && !err.expose ? 'Something went wrong' : err.message })
  })

  return app
}
