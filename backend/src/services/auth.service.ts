import { prisma } from '../lib/prisma'
import { hashPassword, verifyPassword } from '../lib/password'
import { AppError } from '../lib/errors'
import { formatDateOnly, todayDate } from '../lib/dates'
import { presentUser } from '../lib/presenters'
import type { AuthUser } from '../types/express'

let dummyHash: Promise<string> | null = null

function placeholderHash() {
  dummyHash ??= hashPassword('invalid-password-placeholder')
  return dummyHash
}

export async function authenticate(email: string, password: string) {
  const normalized = email.trim().toLowerCase()
  const user = await prisma.user.findUnique({ where: { email: normalized } })
  const hash = user?.passwordHash ?? (await placeholderHash())
  const matches = await verifyPassword(password, hash)

  if (!user || !matches || !user.isActive) {
    throw new AppError(401, 'Invalid email or password')
  }

  return user
}

export async function sessionAlerts(user: AuthUser) {
  const today = todayDate()
  const scope =
    user.role === 'ADMIN'
      ? { deletedAt: null }
      : { deletedAt: null, assigneeId: user.id }

  const [overdue, inReview, overdueItems, reviewItems] = await Promise.all([
    prisma.task.count({
      where: { ...scope, status: { not: 'COMPLETED' }, targetDate: { lt: today } },
    }),
    prisma.task.count({ where: { ...scope, status: 'IN_REVIEW' } }),
    prisma.task.findMany({
      where: { ...scope, status: { not: 'COMPLETED' }, targetDate: { lt: today } },
      orderBy: { targetDate: 'asc' },
      take: 4,
      select: { id: true, issue: true, serialNumber: true, targetDate: true },
    }),
    prisma.task.findMany({
      where: { ...scope, status: 'IN_REVIEW' },
      orderBy: { updatedAt: 'desc' },
      take: 4,
      select: { id: true, issue: true, serialNumber: true, targetDate: true },
    }),
  ])

  const items = [
    ...overdueItems.map((task) => ({
      id: task.id,
      issue: task.issue,
      serialNumber: task.serialNumber,
      targetDate: formatDateOnly(task.targetDate),
      kind: 'overdue' as const,
    })),
    ...reviewItems.map((task) => ({
      id: task.id,
      issue: task.issue,
      serialNumber: task.serialNumber,
      targetDate: formatDateOnly(task.targetDate),
      kind: 'in_review' as const,
    })),
  ].slice(0, 6)

  return { overdue, inReview, items }
}

export async function updateOwnProfile(userId: string, name: string) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { name: name.trim() },
  })
  return presentUser(user)
}

export async function changeOwnPassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !user.isActive) throw new AppError(401, 'Authentication required')
  const matches = await verifyPassword(currentPassword, user.passwordHash)
  if (!matches) throw new AppError(400, 'Current password is incorrect')
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  })
}
