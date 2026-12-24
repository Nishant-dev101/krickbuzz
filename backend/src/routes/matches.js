import { Router } from 'express'
import { Ball } from '../models/Ball.js'

export const matchesRouter = Router()

matchesRouter.get('/api/health', (req, res) => res.json({ status: 'ok' }))

matchesRouter.get('/api/matches', (req, res) => {
  res.json({ matches: [{ id: 'demo', name: 'Demo T20', status: 'live' }] })
})

matchesRouter.get('/api/matches/:id/balls', async (req, res, next) => {
  try {
    const { id } = req.params

    if (req.query.last) {
      const n = Math.min(Number(req.query.last) || 50, 500)
      const latest = await Ball.find({ matchId: id }).sort({ seq: -1 }).limit(n).lean()
      return res.json({ balls: latest.reverse() })
    }

    const since = Number(req.query.since) || 0
    const balls = await Ball.find({ matchId: id, seq: { $gt: since } })
      .sort({ seq: 1 })
      .limit(1000)
      .lean()
    res.json({ balls })
  } catch (err) {
    next(err)
  }
})
