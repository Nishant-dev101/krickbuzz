import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { authRouter } from './routes/auth.js'
import { matchesRouter } from './routes/matches.js'

export const createApp = () => {
  const app = express()
  app.use(cors({ origin: config.clientOrigin }))
  app.use(express.json())
  app.use(authRouter)
  app.use(matchesRouter)

  app.use((err, req, res, _next) => {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  })

  return app
}
