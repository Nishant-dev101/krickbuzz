import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  askRateLimit,
  rateLimit,
} from '../src/middleware/rateLimit.js'

const makeResponse = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  return res
}

describe('chat rate limit', () => {
  it('allows five messages per user in ten seconds', () => {
    const next = vi.fn()
    const req = { user: { _id: 'rate-limit-test-user' } }

    for (let index = 0; index < 5; index += 1) {
      rateLimit(req, makeResponse(), next)
    }

    const res = makeResponse()
    rateLimit(req, res, next)

    expect(next).toHaveBeenCalledTimes(5)
    expect(res.statusCode).toBe(429)
    expect(res.body).toEqual({ error: 'Too many messages' })
  })

  it('allows requests again after the ten-second window', () => {
    vi.useFakeTimers()
    const next = vi.fn()
    const req = { user: { _id: 'rate-limit-window-test-user' } }

    for (let index = 0; index < 5; index += 1) {
      rateLimit(req, makeResponse(), next)
    }
    vi.advanceTimersByTime(10_001)
    rateLimit(req, makeResponse(), next)

    expect(next).toHaveBeenCalledTimes(6)
  })

  it('limits ask requests to ten per IP per minute', () => {
    const next = vi.fn()
    const req = { ip: '192.0.2.1' }

    for (let index = 0; index < 10; index += 1) {
      askRateLimit(req, makeResponse(), next)
    }

    const res = makeResponse()
    askRateLimit(req, res, next)

    expect(next).toHaveBeenCalledTimes(10)
    expect(res.statusCode).toBe(429)
    expect(res.body).toEqual({ error: 'Too many questions' })
  })
})

afterEach(() => {
  vi.useRealTimers()
})
