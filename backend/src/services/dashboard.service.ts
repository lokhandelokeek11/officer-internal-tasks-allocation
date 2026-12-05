import { prisma } from '../lib/prisma'
import {
  addDays,
  dateOnlyInZone,
  eachDate,
  parseDateOnly,
  todayDate,
  trendWindow,
  type TrendRange,
} from '../lib/dates'
import { presentTask, taskStats } from '../lib/presenters'

const listInclude = {
  assignee: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true } },
} as const

async function completionTrend(range: TrendRange) {
  const { from, to } = trendWindow(range)
  const rows = await prisma.task.findMany({
    where: {
      deletedAt: null,
      status: 'COMPLETED',
      completedAt: {
        gte: parseDateOnly(addDays(from, -1)),
        lt: parseDateOnly(addDays(to, 2)),
      },
    },
    select: { completedAt: true },
  })

  const counts = new Map<string, number>()
  for (const row of rows) {
    if (!row.completedAt) continue
    const day = dateOnlyInZone(row.completedAt)
    if (day < from || day > to) continue
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }

  return eachDate(from, to).map((date) => ({ date, count: counts.get(date) ?? 0 }))
}

export async function adminDashboard(trend: TrendRange) {
  const today = todayDate()
  const active = { deletedAt: null }

  const [grouped, overdue, recent, overdueTasks, employees, trendPoints] = await Promise.all([
    prisma.task.groupBy({
      by: ['status'],
      where: active,
      _count: { _all: true },
    }),
    prisma.task.count({
      where: { ...active, status: { not: 'COMPLETED' }, targetDate: { lt: today } },
    }),
    prisma.task.findMany({
      where: active,
      orderBy: { updatedAt: 'desc' },
      take: 8,
      include: listInclude,
    }),
    prisma.task.findMany({
      where: { ...active, status: { not: 'COMPLETED' }, targetDate: { lt: today } },
      orderBy: { targetDate: 'asc' },
      take: 8,
      include: listInclude,
    }),
    prisma.user.findMany({
      where: { role: 'EMPLOYEE' },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        assignedTasks: { where: active, select: { status: true, targetDate: true } },
      },
    }),
    completionTrend(trend),
  ])

  const counts = { PENDING: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 }
  for (const row of grouped) counts[row.status] = row._count._all
  const total = counts.PENDING + counts.IN_PROGRESS + counts.IN_REVIEW + counts.COMPLETED

  return {
    kpis: {
      total,
      completed: counts.COMPLETED,
      pending: counts.PENDING,
      inProgress: counts.IN_PROGRESS,
      inReview: counts.IN_REVIEW,
      overdue,
    },
    statusOverview: [
      { status: 'PENDING' as const, count: counts.PENDING },
      { status: 'IN_PROGRESS' as const, count: counts.IN_PROGRESS },
      { status: 'IN_REVIEW' as const, count: counts.IN_REVIEW },
      { status: 'COMPLETED' as const, count: counts.COMPLETED },
    ],
    completionTrend: trendPoints,
    employeePerformance: employees.map((employee) => ({
      id: employee.id,
      name: employee.name,
      email: employee.email,
      isActive: employee.isActive,
      ...taskStats(employee.assignedTasks, today),
    })),
    recentTasks: recent.map((task) => presentTask(task, today)),
    overdueTasks: overdueTasks.map((task) => presentTask(task, today)),
  }
}

export async function employeeDashboard(userId: string) {
  const today = todayDate()
  const where = { deletedAt: null, assigneeId: userId }
  const [grouped, overdue, upcoming, recentAssigned, recentUpdates] = await Promise.all([
    prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.task.findMany({
      where: { ...where, status: { not: 'COMPLETED' }, targetDate: { lt: today } },
      orderBy: { targetDate: 'asc' },
      take: 5,
      include: listInclude,
    }),
    prisma.task.findMany({
      where: { ...where, status: { not: 'COMPLETED' }, targetDate: { gte: today } },
      orderBy: { targetDate: 'asc' },
      take: 5,
      include: listInclude,
    }),
    prisma.task.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: listInclude,
    }),
    prisma.task.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 5,
      include: listInclude,
    }),
  ])

  const counts = { PENDING: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 }
  for (const row of grouped) counts[row.status] = row._count._all
  const total = counts.PENDING + counts.IN_PROGRESS + counts.IN_REVIEW + counts.COMPLETED

  return {
    kpis: {
      total,
      pending: counts.PENDING,
      inProgress: counts.IN_PROGRESS,
      inReview: counts.IN_REVIEW,
      completed: counts.COMPLETED,
      overdue: overdue.length < 5
        ? overdue.length
        : await prisma.task.count({
            where: { ...where, status: { not: 'COMPLETED' }, targetDate: { lt: today } },
          }),
    },
    upcoming: upcoming.map((task) => presentTask(task, today)),
    overdueTasks: overdue.map((task) => presentTask(task, today)),
    recentAssigned: recentAssigned.map((task) => presentTask(task, today)),
    recentUpdates: recentUpdates.map((task) => presentTask(task, today)),
  }
}
