import { Router } from 'express'
import { Ball } from '../models/Ball.js'
import { buildScorecard } from '../services/scorecard.js'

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

matchesRouter.get('/api/matches/:id/scorecard', async (req, res, next) => {
  try {
    const { id } = req.params
    if (id !== 'demo') {
      return res.status(404).json({ error: 'Match not found' })
    }

    const highestCycle = await Ball.findOne({ matchId: id }).sort({ cycle: -1, seq: -1 }).lean()
    if (!highestCycle) {
      return res.status(404).json({ error: 'No balls found' })
    }

    const balls = await Ball.find({ matchId: id, cycle: highestCycle.cycle })
      .sort({ seq: 1 })
      .lean()

    res.json({
      matchId: id,
      cycle: highestCycle.cycle,
      ...buildScorecard(balls),
    })
  } catch (err) {
    next(err)
  }
})
