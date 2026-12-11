const requestsPerWindow = 10
const windowMs = 60 * 1000
const userWindows = new Map()

export function taskSummaryRateLimit(req, res, next) {
  const now = Date.now()

  for (const [userId, window] of userWindows) {
    if (window.resetAt <= now) userWindows.delete(userId)
  }

  const current = userWindows.get(req.user.id)
  if (!current || current.resetAt <= now) {
    userWindows.set(req.user.id, { count: 1, resetAt: now + windowMs })
    return next()
  }

  if (current.count >= requestsPerWindow) {
    res.set('Retry-After', String(Math.ceil((current.resetAt - now) / 1000)))
    return res.status(429).json({
      success: false,
      message: 'Too many summary requests. Please try again shortly.',
      errors: [],
    })
  }

  current.count += 1
  return next()
}
