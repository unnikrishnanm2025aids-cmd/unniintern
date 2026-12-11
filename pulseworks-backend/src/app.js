import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import taskRoutes from './routes/taskRoutes.js'
import userRoutes from './routes/userRoutes.js'
import authRoutes from './routes/authRoutes.js'
import workspaceRoutes from './routes/workspaceRoutes.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'

const defaultOrigins = ['http://localhost:5173', 'http://localhost:5174']

export function getAllowedOrigins(value = process.env.FRONTEND_ORIGINS) {
  const production = process.env.NODE_ENV === 'production'
  const configuredOrigins = value ?? (production ? '' : defaultOrigins.join(','))
  const origins = configuredOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (origins.includes('*')) {
    throw new Error('FRONTEND_ORIGINS must contain explicit origins, not a wildcard.')
  }
  if (production && origins.length === 0) {
    throw new Error('FRONTEND_ORIGINS must be configured in production.')
  }
  if (production && origins.some((origin) => {
    try {
      const url = new URL(origin)
      return url.protocol !== 'https:' || url.origin !== origin
    } catch {
      return true
    }
  })) {
    throw new Error('FRONTEND_ORIGINS must contain valid HTTPS origins in production.')
  }

  return origins
}

export function createApp() {
  const app = express()
  const allowedOrigins = new Set(getAllowedOrigins())

  app.disable('x-powered-by')
  app.use(helmet({
    strictTransportSecurity: process.env.NODE_ENV === 'production'
      ? { maxAge: 31_536_000, includeSubDomains: true }
      : false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  }))
  app.use(cors({
    credentials: true,
    optionsSuccessStatus: 204,
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true)
      } else {
        const error = new Error('Origin is not allowed.')
        error.status = 403
        error.code = 'CORS_ORIGIN_DENIED'
        callback(error)
      }
    },
  }))
  app.use(express.json({ limit: '32kb', strict: true }))

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok' } })
  })
  app.use('/api/auth', authRoutes)
  app.use('/api/tasks', taskRoutes)
  app.use('/api/users', userRoutes)
  app.use('/api/workspace', workspaceRoutes)
  app.use(notFound)
  app.use(errorHandler)

  return app
}

export default createApp
