const requestsByUser = new Map()
const requestsByIp = new Map()

const isLimited = (requestsByKey, key, maxRequests, windowMs) => {
  const now = Date.now()
  const requests = (requestsByKey.get(key) || []).filter(
    (time) => now - time < windowMs,
  )

  if (requests.length >= maxRequests) {
    requestsByKey.set(key, requests)
    return true
  }

  requests.push(now)
  requestsByKey.set(key, requests)
  return false
}

export const rateLimit = (req, res, next) => {
  const userId = String(req.user._id)
  if (isLimited(requestsByUser, userId, 5, 10_000)) {
    return res.status(429).json({ error: 'Too many messages' })
  }
  next()
}

export const askRateLimit = (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress
  if (isLimited(requestsByIp, ip, 10, 60_000)) {
    return res.status(429).json({ error: 'Too many questions' })
  }
  next()
}
