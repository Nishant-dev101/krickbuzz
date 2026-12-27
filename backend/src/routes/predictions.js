import { Router } from 'express'
import { Ball } from '../models/Ball.js'
import { Prediction } from '../models/Prediction.js'
import { requireAuth } from '../middleware/auth.js'
import { getState } from '../simulator/runner.js'
import { getLeaderboard } from '../services/predictionScoring.js'
import { config } from '../config.js'

export const predictionsRouter = Router()
const validBuckets = ['0-5', '6-10', '11+']
const inningsOvers =
  Number.isInteger(config.inningsOvers) && config.inningsOvers > 0
    ? config.inningsOvers
    : 20

predictionsRouter.get('/api/matches/:id/predictions/next', async (req, res) => {
  if (req.params.id !== 'demo') {
    return res.status(404).json({ error: 'Match not found' })
  }

  const state = await getState()
  const overStarted = await Ball.exists({
    matchId: req.params.id,
    cycle: state.cycle,
    innings: state.innings,
    over: state.over,
  })

  if (!overStarted) {
    return res.json({
      target: { cycle: state.cycle, innings: state.innings, over: state.over },
    })
  }

  if (state.over < inningsOvers - 1) {
    return res.json({
      target: {
        cycle: state.cycle,
        innings: state.innings,
        over: state.over + 1,
      },
    })
  }

  const target =
    state.innings === 1 ? { cycle: state.cycle, innings: 2, over: 0 } : null
  res.json({ target })
})

predictionsRouter.post(
  '/api/matches/:id/predictions',
  requireAuth,
  async (req, res, next) => {
    if (req.params.id !== 'demo') {
      return res.status(404).json({ error: 'Match not found' })
    }

    const { innings, over, bucket } = req.body || {}
    if (
      ![1, 2].includes(innings) ||
      !Number.isInteger(over) ||
      over < 0 ||
      over >= inningsOvers ||
      !validBuckets.includes(bucket)
    ) {
      return res.status(400).json({ error: 'Invalid prediction' })
    }

    try {
      const state = await getState()
      if (innings < state.innings) {
        return res.status(409).json({ error: 'Over already started' })
      }

      const started = await Ball.exists({
        matchId: req.params.id,
        cycle: state.cycle,
        innings,
        over,
      })
      if (started) {
        return res.status(409).json({ error: 'Over already started' })
      }

      const prediction = await Prediction.create({
        matchId: req.params.id,
        userId: req.user._id,
        cycle: state.cycle,
        innings,
        over,
        bucket,
      })
      res.status(201).json({ prediction })
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ error: 'Already predicted this over' })
      }
      next(err)
    }
  },
)

predictionsRouter.get(
  '/api/matches/:id/predictions/recent',
  requireAuth,
  async (req, res, next) => {
    if (req.params.id !== 'demo') {
      return res.status(404).json({ error: 'Match not found' })
    }

    try {
      const prediction = await Prediction.findOne({
        matchId: req.params.id,
        userId: req.user._id,
        points: { $ne: null },
      })
        .sort({ cycle: -1, innings: -1, over: -1 })
        .lean()
      res.json({ prediction })
    } catch (err) {
      next(err)
    }
  },
)

predictionsRouter.get(
  '/api/matches/:id/predictions',
  requireAuth,
  async (req, res, next) => {
    if (req.params.id !== 'demo') {
      return res.status(404).json({ error: 'Match not found' })
    }

    const { cycle, innings, over } = req.query
    const parsedCycle = Number(cycle)
    const parsedInnings = Number(innings)
    const parsedOver = Number(over)
    if (
      !Number.isInteger(parsedCycle) ||
      parsedCycle < 1 ||
      ![1, 2].includes(parsedInnings) ||
      !Number.isInteger(parsedOver) ||
      parsedOver < 0 ||
      parsedOver >= inningsOvers
    ) {
      return res.status(400).json({ error: 'Invalid prediction lookup' })
    }

    try {
      const prediction = await Prediction.findOne({
        matchId: req.params.id,
        userId: req.user._id,
        cycle: parsedCycle,
        innings: parsedInnings,
        over: parsedOver,
      }).lean()
      res.json({ prediction })
    } catch (err) {
      next(err)
    }
  },
)

predictionsRouter.get('/api/matches/:id/leaderboard', async (req, res) => {
  if (req.params.id !== 'demo') {
    return res.status(404).json({ error: 'Match not found' })
  }
  res.json({ leaderboard: await getLeaderboard(req.params.id) })
})
