import { PrismaClient } from '@prisma/client'
import { config } from '../config'

/**
 * Normalize Supabase pooler URLs for serverless runtimes so Vercel functions
 * use transaction mode (port 6543) with a single connection per instance
 * instead of exhausting Supabase session mode's 15-client limit.
 */
function getRuntimeDatabaseUrl(): string {
  const raw = config.databaseUrl
  if (!config.isVercel && !config.isProduction) {
    return raw
  }

  try {
    const parsed = new URL(raw)
    if (parsed.hostname.endsWith('.pooler.supabase.com')) {
      if (parsed.port === '' || parsed.port === '5432') {
        parsed.port = '6543'
      }
      if (parsed.port === '6543' && !parsed.searchParams.has('pgbouncer')) {
        parsed.searchParams.set('pgbouncer', 'true')
      }
    }
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '1')
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '20')
    }
    return parsed.toString()
  } catch {
    return raw
  }
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: getRuntimeDatabaseUrl(),
      },
    },
  })

globalForPrisma.prisma = prisma
