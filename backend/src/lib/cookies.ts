import type { CookieOptions } from 'express'
import { config } from '../config'

const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000
const SESSION_MS = 12 * 60 * 60 * 1000

function baseCookieOptions(): CookieOptions {
  const crossSiteHttps = config.isProduction || config.isVercel
  return {
    httpOnly: true,
    secure: crossSiteHttps,
    sameSite: crossSiteHttps ? 'none' : 'lax',
    path: '/',
  }
}

export function authCookieOptions(remember: boolean): CookieOptions {
  return {
    ...baseCookieOptions(),
    maxAge: remember ? REMEMBER_MS : SESSION_MS,
  }
}

export function clearCookieOptions(): CookieOptions {
  return baseCookieOptions()
}
