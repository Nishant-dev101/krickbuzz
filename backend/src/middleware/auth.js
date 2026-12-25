import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/User.js'

export const requireAuth = async (req, res, next) => {
  const authorization = req.get('authorization') || ''
  const [scheme, token] = authorization.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  if (!config.jwtSecret) return next(new Error('JWT_SECRET is required'))

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }

  if (!payload || typeof payload !== 'object' || !payload.id) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }

  const user = await User.findById(payload.id)
  if (!user) return res.status(401).json({ error: 'Invalid or expired token' })
  req.user = user
  next()
}

export const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user)
      return res.status(401).json({ error: 'Authentication required' })
    if (req.user.role !== role)
      return res.status(403).json({ error: 'Forbidden' })
    next()
  }
}

export const optionalAuth = (req, res, next) => {
  const authorization = req.get('authorization')
  if (!authorization) return next()
  return requireAuth(req, res, next)
}
