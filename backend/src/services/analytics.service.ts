import type { Prisma, TaskStatus } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { config } from '../config'
import { AppError } from '../lib/errors'
import {
  addDays,
  calendarToday,
  dateOnlyInZone,
  eachDate,
  eachMonth,
  formatDateOnly,
  parseDateOnly,
  periodWindow,
  todayDate,
  type AnalyticsPeriod,
} from '../lib/dates'
import { presentTask, taskStats } from '../lib/presenters'

const STATUS_ORDER: TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED']

export async function getAnalytics(period: AnalyticsPeriod, from?: string, to?: string) {
  if (period === 'custom') {
    if (!from || !to) throw new AppError(400, 'Choose a start and end date')
    if (from > to) throw new AppError(400, 'Start date cannot be after the end date')
    if (eachDate(from, to).length > 366) throw new AppError(400, 'Date range cannot exceed 366 days')
  }

  const window = periodWindow(period, from, to)
  const today = todayDate()
  const dateFilter = {
    gte: parseDateOnly(window.from),
    lte: parseDateOnly(window.to),
  }

  const [tasks, employees, completedRows] = await Promise.all([
    prisma.task.findMany({
      where: { deletedAt: null, date: dateFilter },
      select: { status: true, targetDate: true, assigneeId: true, completedAt: true },
    }),
    prisma.user.findMany({
      where: { role: 'EMPLOYEE' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true, isActive: true },
    }),
    prisma.task.findMany({
      where: {
        deletedAt: null,
        status: 'COMPLETED',
        completedAt: {
          gte: parseDateOnly(addDays(window.from, -1)),
          lt: parseDateOnly(addDays(window.to, 2)),
        },
      },
      select: { completedAt: true },
    }),
  ])

  const counts = { PENDING: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 }
  let overdue = 0
  const byEmployee = new Map<string, Array<{ status: TaskStatus; targetDate: Date }>>()

  for (const task of tasks) {
    counts[task.status] += 1
    if (task.status !== 'COMPLETED' && task.targetDate.getTime() < today.getTime()) overdue += 1
    const bucket = byEmployee.get(task.assigneeId) ?? []
    bucket.push(task)
    byEmployee.set(task.assigneeId, bucket)
  }

  const total = tasks.length
  const completionRate = total === 0 ? 0 : Math.round((counts.COMPLETED / total) * 1000) / 10

  const dailyMap = new Map<string, number>()
  const monthlyMap = new Map<string, number>()
  for (const row of completedRows) {
    if (!row.completedAt) continue
    const day = dateOnlyInZone(row.completedAt)
    if (day < window.from || day > window.to) continue
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1)
    const month = day.slice(0, 7)
    monthlyMap.set(month, (monthlyMap.get(month) ?? 0) + 1)
  }

  return {
    period,
    range: window,
    kpis: {
      total,
      completed: counts.COMPLETED,
      completionRate,
      pending: counts.PENDING,
      inReview: counts.IN_REVIEW,
      overdue,
      inProgress: counts.IN_PROGRESS,
    },
    statusDistribution: STATUS_ORDER.map((status) => ({ status, count: counts[status] })),
    dailyCompletion: eachDate(window.from, window.to).map((date) => ({
      date,
      count: dailyMap.get(date) ?? 0,
    })),
    monthlyCompletion: eachMonth(window.from, window.to).map((month) => ({
      month,
      count: monthlyMap.get(month) ?? 0,
    })),
    employeePerformance: employees.map((employee) => ({
      id: employee.id,
      name: employee.name,
      email: employee.email,
      isActive: employee.isActive,
      ...taskStats(byEmployee.get(employee.id) ?? [], today),
    })),
    assignedVsCompleted: employees.map((employee) => {
      const stats = taskStats(byEmployee.get(employee.id) ?? [], today)
      return { name: employee.name, assigned: stats.total, completed: stats.completed }
    }),
  }
}

export async function getReport(query: {
  from?: string
  to?: string
  employeeId?: string
  status?: TaskStatus
  view?: 'overdue'
}) {
  if (query.from && query.to && query.from > query.to) {
    throw new AppError(400, 'Start date cannot be after the end date')
  }

  const today = todayDate()
  const where: Prisma.TaskWhereInput = { deletedAt: null }
  if (query.employeeId) where.assigneeId = query.employeeId
  if (query.from || query.to) {
    where.date = {
      ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
      ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
    }
  }
  if (query.view === 'overdue') {
    where.status = { not: 'COMPLETED' }
    where.targetDate = { lt: today }
  } else if (query.status) {
    where.status = query.status
  }

  const overdueWhere: Prisma.TaskWhereInput =
    where.status === 'COMPLETED'
      ? { ...where, id: { in: [] } }
      : {
          ...where,
          status: where.status ?? { not: 'COMPLETED' },
          targetDate: { lt: today },
        }

  const [total, grouped, overdue, tasks] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.task.count({ where: overdueWhere }),
    prisma.task.findMany({
      where,
      orderBy: { serialNumber: 'asc' },
      take: 2000,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        comments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { comment: true },
        },
      },
    }),
  ])

  const counts = { PENDING: 0, IN_PROGRESS: 0, IN_REVIEW: 0, COMPLETED: 0 }
  for (const row of grouped) counts[row.status] = row._count._all

  return {
    organizationName: config.organizationName,
    generatedAt: new Date().toISOString(),
    today: calendarToday(),
    range: { from: query.from ?? null, to: query.to ?? null },
    summary: {
      total,
      completed: counts.COMPLETED,
      pending: counts.PENDING,
      inProgress: counts.IN_PROGRESS,
      inReview: counts.IN_REVIEW,
      overdue,
    },
    total,
    truncated: total > tasks.length,
    tasks: tasks.map((task) => ({
      ...presentTask(task, today),
      reportRemark: task.remark?.trim() || task.comments[0]?.comment || '',
      dateLabel: formatDateOnly(task.date),
      targetLabel: formatDateOnly(task.targetDate),
    })),
  }
}
