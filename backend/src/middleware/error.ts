import type { NextFunction, Request, Response } from 'express'
import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { AppError } from '../lib/errors'
import { config } from '../config'

export function notFound(_req: Request, res: Response) {
  res.status(404).json({
    success: false,
    message: 'The requested resource was not found.',
  })
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const fieldErrors = err.flatten().fieldErrors
    const first = Object.values(fieldErrors).flat().find((item) => typeof item === 'string')
    res.status(400).json({
      success: false,
      message: first ?? 'Please check the form and try again.',
      errors: err.flatten(),
    })
    return
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.details,
    })
    return
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    res.status(409).json({
      success: false,
      message: 'A record with that value already exists.',
    })
    return
  }

  console.error(err)
  res.status(500).json({
    success: false,
    message: 'Something went wrong. Please try again.',
    ...(config.isProduction ? {} : { detail: err instanceof Error ? err.message : 'Unknown error' }),
  })
}
