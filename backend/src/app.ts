import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config'
import { errorHandler, notFound } from './middleware/error'
import { adminRouter } from './routes/admin.routes'
import { authRouter } from './routes/auth.routes'
import { employeeRouter } from './routes/employee.routes'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  if (config.isProduction || config.isVercel) app.set('trust proxy', 1)

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  )
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true)
        const normalized = origin.replace(/\/+$/, '')
        callback(null, config.frontendOrigins.includes(normalized))
      },
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  app.get(['/', '/api', '/api/health'], (_req, res) => {
    res.json({ success: true, data: { status: 'ok' } })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api/employee', employeeRouter)

  app.use(notFound)
  app.use(errorHandler)
  return app
}
