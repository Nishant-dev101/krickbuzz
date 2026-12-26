import { Router } from 'express'
import { askRateLimit } from '../middleware/rateLimit.js'
import { answerQuestion } from '../services/ask.js'

export const askRouter = Router()

const validateMatch = (req, res, next) => {
  if (req.params.id !== 'demo') {
    return res.status(404).json({ error: 'Match not found' })
  }
  next()
}

const validateQuestion = (req, res, next) => {
  const question = req.body?.question
  if (typeof question !== 'string') {
    return res.status(400).json({ error: 'Question must be 1-200 characters' })
  }

  req.questionText = question.trim()
  if (!req.questionText || req.questionText.length > 200) {
    return res.status(400).json({ error: 'Question must be 1-200 characters' })
  }

  next()
}

askRouter.post(
  '/api/matches/:id/ask',
  validateMatch,
  validateQuestion,
  askRateLimit,
  async (req, res, next) => {
    try {
      const answer = await answerQuestion(req.questionText, req.params.id)
      res.json({ answer })
    } catch (error) {
      next(error)
    }
  },
)
