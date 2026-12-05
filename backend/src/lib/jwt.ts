import jwt, { type SignOptions } from 'jsonwebtoken'
import { config } from '../config'

export type SessionRole = 'ADMIN' | 'EMPLOYEE'

export type TokenPayload = {
  sub: string
  role: SessionRole
}

export function signToken(payload: TokenPayload, remember: boolean): string {
  const options: SignOptions = { expiresIn: remember ? '30d' : '12h' }
  return jwt.sign(payload, config.jwtSecret, options)
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, config.jwtSecret)
  if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
    throw new Error('Invalid token')
  }
  if (decoded.role !== 'ADMIN' && decoded.role !== 'EMPLOYEE') {
    throw new Error('Invalid token')
  }
  return { sub: decoded.sub, role: decoded.role }
}
