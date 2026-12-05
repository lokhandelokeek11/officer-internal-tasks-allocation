import dotenv from 'dotenv'

dotenv.config()

function required(name: string): string {
  const value = process.env[name]
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable ${name}`)
  }
  return value.trim()
}

const jwtSecret = required('JWT_SECRET')
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters')
}

const nodeEnv = process.env.NODE_ENV ?? 'development'

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv,
  isProduction: nodeEnv === 'production',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  frontendUrl: process.env.FRONTEND_URL?.trim() || 'http://localhost:5173',
  organizationName: process.env.ORGANIZATION_NAME?.trim() || 'Internal Office',
  timezone: process.env.APP_TIMEZONE?.trim() || 'Asia/Kolkata',
  cookieName: 'officetrack_session',
}
