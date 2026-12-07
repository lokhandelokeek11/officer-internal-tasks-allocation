import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { config } from '../config'
import { asyncHandler } from '../lib/async-handler'
import { prisma } from '../lib/prisma'
import { authCookieOptions, clearCookieOptions } from '../lib/cookies'
import { signToken } from '../lib/jwt'
import { presentUser } from '../lib/presenters'
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  updateProfileSchema,
} from '../lib/validators'
import { requireAuth } from '../middleware/auth'
import {
  authenticate,
  changeOwnPassword,
  sessionAlerts,
  updateOwnProfile,
} from '../services/auth.service'

export const authRouter = Router()

const loginLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
})

authRouter.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body)
    const user = await authenticate(body.email, body.password)
    const token = signToken({ sub: user.id, role: user.role }, body.rememberMe)
    res.cookie(config.cookieName, token, authCookieOptions(body.rememberMe))
    const authUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }
    const alerts = await sessionAlerts(authUser)
    res.json({
      success: true,
      message: 'Signed in',
      data: { user: presentUser(user), alerts, token },
    })
  }),
)

authRouter.post(
  '/logout',
  asyncHandler(async (_req, res) => {
    res.clearCookie(config.cookieName, clearCookieOptions())
    res.json({ success: true, message: 'Signed out', data: null })
  }),
)

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } })
    if (!user || !user.isActive) {
      res.clearCookie(config.cookieName, clearCookieOptions())
      res.status(401).json({ success: false, message: 'Authentication required' })
      return
    }
    const authUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }
    const alerts = await sessionAlerts(authUser)
    res.json({ success: true, data: { user: presentUser(user), alerts } })
  }),
)

authRouter.patch(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateProfileSchema.parse(req.body)
    const user = await updateOwnProfile(req.user!.id, body.name)
    res.json({ success: true, message: 'Profile updated', data: { user } })
  }),
)

authRouter.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = changePasswordSchema.parse(req.body)
    await changeOwnPassword(req.user!.id, body.currentPassword, body.newPassword)
    res.json({ success: true, message: 'Password updated', data: null })
  }),
)

authRouter.post(
  '/forgot-password',
  loginLimiter,
  asyncHandler(async (req, res) => {
    forgotPasswordSchema.parse(req.body)
    res.json({
      success: true,
      message:
        'Password resets are handled by your administrator. Ask them to set a new temporary password from Employee Management.',
      data: null,
    })
  }),
)
