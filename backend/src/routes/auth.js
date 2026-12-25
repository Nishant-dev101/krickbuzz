import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/User.js'

export const authRouter = Router()

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const publicUser = (user) => {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
  }
}

const createToken = (user) => {
  if (!config.jwtSecret) throw new Error('JWT_SECRET is required')
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    config.jwtSecret,
    { expiresIn: '7d' },
  )
}

authRouter.post('/api/auth/signup', async (req, res, next) => {
  if (!config.jwtSecret) return next(new Error('JWT_SECRET is required'))

  try {
    const { email, password, name } = req.body || {}
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : ''
    const normalizedName = typeof name === 'string' ? name.trim() : ''

    if (
      !emailPattern.test(normalizedEmail) ||
      typeof password !== 'string' ||
      password.length < 6 ||
      normalizedName.length < 1 ||
      normalizedName.length > 50
    ) {
      return res.status(400).json({
        error:
          'Enter a valid email, a password of at least 6 characters, and a name of 1 to 50 characters',
      })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
      name: normalizedName,
      role: 'fan',
    })

    res.status(201).json({ token: createToken(user), user: publicUser(user) })
  } catch (err) {
    if (err.code === 11000)
      return res.status(409).json({ error: 'Email already registered' })
    next(err)
  }
})

authRouter.post('/api/auth/login', async (req, res, next) => {
  if (!config.jwtSecret) return next(new Error('JWT_SECRET is required'))

  try {
    const { email, password } = req.body || {}
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : ''
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+passwordHash',
    )

    if (
      !user ||
      typeof password !== 'string' ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    res.json({ token: createToken(user), user: publicUser(user) })
  } catch (err) {
    next(err)
  }
})
