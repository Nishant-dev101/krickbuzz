import express from 'express'
import cors from 'cors'
import { matchesRouter } from './routes/matches.js'

export function createApp() {
  const app = express()
  app.use(cors())
  app.use(express.json())
  app.use(matchesRouter)

  app.use((err, req, res, next) => {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  })

  return app
}
