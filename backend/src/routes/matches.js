import { Router } from 'express'
import { Ball } from '../models/Ball.js'
import { buildScorecard } from '../services/scorecard.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { produceBall } from '../simulator/runner.js'
import { Summary } from '../models/Summary.js'

export const matchesRouter = Router()

matchesRouter.get('/api/health', (req, res) => res.json({ status: 'ok' }))

matchesRouter.get('/api/matches', (req, res) => {
  res.json({
    matches: [
      {
        id: 'demo',
        name: 'India vs Australia',
        format: 'T20',
        status: 'live',
      },
    ],
  })
})

matchesRouter.get('/api/matches/:id/balls', async (req, res) => {
  const { id } = req.params

  if (req.query.before) {
    const before = Number(req.query.before)
    if (!Number.isFinite(before) || before < 1) {
      return res.status(400).json({ error: 'Invalid before sequence' })
    }
    const n = Math.min(Number(req.query.last) || 30, 100)
    const older = await Ball.find({ matchId: id, seq: { $lt: before } })
      .sort({ seq: -1 })
      .limit(n)
      .lean()
    return res.json({ balls: older.reverse() })
  }

  if (req.query.last) {
    const n = Math.min(Number(req.query.last) || 50, 500)
    const latest = await Ball.find({ matchId: id })
      .sort({ seq: -1 })
      .limit(n)
      .lean()
    return res.json({ balls: latest.reverse() })
  }

  const requestedSince = req.query.since
  const parsedSince =
    typeof requestedSince === 'string' ? Number(requestedSince) : 0
  const since =
    Number.isFinite(parsedSince) && parsedSince >= 0 ? parsedSince : 0
  const balls = await Ball.find({ matchId: id, seq: { $gt: since } })
    .sort({ seq: 1 })
    .lean()
  res.json({ balls })
})

matchesRouter.get('/api/matches/:id/scorecard', async (req, res) => {
  const { id } = req.params
  if (id !== 'demo') {
    return res.status(404).json({ error: 'Match not found' })
  }

  const highestCycle = await Ball.findOne({ matchId: id })
    .sort({ cycle: -1, seq: -1 })
    .lean()
  if (!highestCycle) {
    return res.status(404).json({ error: 'No balls found' })
  }

  const balls = await Ball.find({ matchId: id, cycle: highestCycle.cycle })
    .sort({ seq: 1 })
    .lean()
  const latestBall = balls.at(-1)

  res.json({
    matchId: id,
    cycle: highestCycle.cycle,
    latestBall: {
      batter: latestBall.batter,
      bowler: latestBall.bowler,
    },
    ...buildScorecard(balls),
  })
})

matchesRouter.get('/api/matches/:id/summaries', async (req, res) => {
  const { id } = req.params
  if (id !== 'demo') {
    return res.status(404).json({ error: 'Match not found' })
  }

  const requested = Number.parseInt(req.query.last, 10)
  const limit = Number.isInteger(requested)
    ? Math.min(Math.max(requested, 1), 20)
    : 5
  const summaries = await Summary.find({ matchId: id })
    .sort({ afterSeq: -1 })
    .limit(limit)
    .lean()

  res.json({ summaries: summaries.reverse() })
})

matchesRouter.post(
  '/api/matches/:id/simulate',
  requireAuth,
  requireRole('admin'),
  async (req, res) => {
    if (req.params.id !== 'demo') {
      return res.status(404).json({ error: 'Match not found' })
    }

    const ball = await produceBall()
    res.json({ ball: ball.toObject() })
  },
)
