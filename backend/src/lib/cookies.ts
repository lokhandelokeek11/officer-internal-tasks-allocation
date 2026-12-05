import type { CookieOptions } from 'express'
import { config } from '../config'

const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000
const SESSION_MS = 12 * 60 * 60 * 1000

export function authCookieOptions(remember: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: remember ? REMEMBER_MS : SESSION_MS,
  }
}

export function clearCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
  }
}
