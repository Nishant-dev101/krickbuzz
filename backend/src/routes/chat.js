import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'
import { Message } from '../models/Message.js'
import { broadcast } from '../realtime/hub.js'
import { moderate } from '../services/moderation.js'

export const chatRouter = Router()

const validateMessage = (req, res, next) => {
  const text = req.body?.text
  if (typeof text !== 'string') {
    return res.status(400).json({ error: 'Message must be 1-300 characters' })
  }

  req.messageText = text.trim()
  if (!req.messageText || req.messageText.length > 300) {
    return res.status(400).json({ error: 'Message must be 1-300 characters' })
  }

  next()
}

const toChatMessage = (message) => ({
  id: String(message._id),
  name: message.name,
  text: message.text,
  createdAt: message.createdAt,
})

chatRouter.get('/api/matches/:id/chat', async (req, res) => {
  if (req.params.id !== 'demo') {
    return res.status(404).json({ error: 'Match not found' })
  }

  const requested = Number.parseInt(req.query.last, 10)
  const limit = Number.isInteger(requested)
    ? Math.min(Math.max(requested, 1), 100)
    : 50
  const messages = await Message.find({ matchId: req.params.id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean()

  res.json({ messages: messages.reverse().map(toChatMessage) })
})

chatRouter.post(
  '/api/matches/:id/chat',
  requireAuth,
  validateMessage,
  rateLimit,
  async (req, res, next) => {
    if (req.params.id !== 'demo') {
      return res.status(404).json({ error: 'Match not found' })
    }

    try {
      const result = await moderate(req.messageText)
      if (!result.allowed) {
        return res.status(422).json({ error: 'Message blocked by moderation' })
      }

      const message = await Message.create({
        matchId: req.params.id,
        userId: req.user._id,
        name: req.user.name,
        text: req.messageText,
      })
      const chatMessage = toChatMessage(message)

      broadcast(req.params.id, { type: 'chat', ...chatMessage })
      res.status(201).json({ message: chatMessage })
    } catch (error) {
      next(error)
    }
  },
)
