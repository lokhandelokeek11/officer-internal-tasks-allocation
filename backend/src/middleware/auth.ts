import { prisma } from '../lib/prisma'
import { verifyToken } from '../lib/jwt'
import { config } from '../config'
import { AppError } from '../lib/errors'
import { asyncHandler } from '../lib/async-handler'
import type { AuthUser } from '../types/express'

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined
  const token = req.cookies?.[config.cookieName] || bearerToken
  if (typeof token !== 'string' || token.length === 0) {
    throw new AppError(401, 'Authentication required')
  }

  let payload: { sub: string }
  try {
    payload = verifyToken(token)
  } catch {
    throw new AppError(401, 'Authentication required')
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } })
  if (!user || !user.isActive) {
    throw new AppError(401, 'Authentication required')
  }

  const authUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  }
  req.user = authUser
  next()
})

export function requireRole(...roles: Array<AuthUser['role']>) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new AppError(401, 'Authentication required')
    }
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to access this resource')
    }
    next()
  })
}
