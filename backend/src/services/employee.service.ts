import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { AppError } from '../lib/errors'
import { hashPassword } from '../lib/password'
import { presentTask, presentUser, taskStats } from '../lib/presenters'
import { todayDate } from '../lib/dates'

const taskSnapshot = { status: true, targetDate: true } as const

export async function listEmployees(query: {
  page: number
  pageSize: number
  search?: string
  isActive?: 'true' | 'false'
  purpose?: 'options'
}) {
  if (query.purpose === 'options') {
    const employees = await prisma.user.findMany({
      where: { role: 'EMPLOYEE', isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true },
      take: 500,
    })
    return { items: employees }
  }

  const where: Prisma.UserWhereInput = { role: 'EMPLOYEE' }
  if (query.isActive) where.isActive = query.isActive === 'true'
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ]
  }

  const skip = (query.page - 1) * query.pageSize
  const today = todayDate()
  const [total, employees] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { name: 'asc' },
      skip,
      take: query.pageSize,
      include: {
        assignedTasks: {
          where: { deletedAt: null },
          select: taskSnapshot,
        },
      },
    }),
  ])

  return {
    items: employees.map((employee) => ({
      ...presentUser(employee),
      stats: taskStats(employee.assignedTasks, today),
    })),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  }
}

export async function getEmployee(id: string) {
  const today = todayDate()
  const employee = await prisma.user.findFirst({
    where: { id, role: 'EMPLOYEE' },
    include: {
      assignedTasks: {
        where: { deletedAt: null },
        select: taskSnapshot,
      },
    },
  })
  if (!employee) throw new AppError(404, 'Employee not found')

  const recentTasks = await prisma.task.findMany({
    where: { assigneeId: id, deletedAt: null },
    orderBy: { updatedAt: 'desc' },
    take: 8,
    include: {
      assignee: { select: { id: true, name: true, email: true } },
    },
  })

  return {
    ...presentUser(employee),
    stats: taskStats(employee.assignedTasks, today),
    recentTasks: recentTasks.map((task) => presentTask(task, today)),
  }
}

export async function createEmployee(input: { name: string; email: string; password: string }) {
  const email = input.email.trim().toLowerCase()
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) throw new AppError(409, 'An account with this email already exists')

  const employee = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      passwordHash: await hashPassword(input.password),
      role: 'EMPLOYEE',
      isActive: true,
    },
  })
  return presentUser(employee)
}

export async function updateEmployee(id: string, input: { name: string; email: string }) {
  const employee = await prisma.user.findFirst({ where: { id, role: 'EMPLOYEE' } })
  if (!employee) throw new AppError(404, 'Employee not found')

  const email = input.email.trim().toLowerCase()
  const clash = await prisma.user.findUnique({ where: { email } })
  if (clash && clash.id !== id) throw new AppError(409, 'An account with this email already exists')

  const updated = await prisma.user.update({
    where: { id },
    data: { name: input.name.trim(), email },
  })
  return presentUser(updated)
}

export async function setEmployeeStatus(id: string, isActive: boolean, actorId: string) {
  if (id === actorId) throw new AppError(400, 'You cannot change your own account status')
  const employee = await prisma.user.findFirst({ where: { id, role: 'EMPLOYEE' } })
  if (!employee) throw new AppError(404, 'Employee not found')
  const updated = await prisma.user.update({ where: { id }, data: { isActive } })
  return presentUser(updated)
}

export async function resetEmployeePassword(id: string, password: string) {
  const employee = await prisma.user.findFirst({ where: { id, role: 'EMPLOYEE' } })
  if (!employee) throw new AppError(404, 'Employee not found')
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(password) },
  })
}

export async function employeeProfile(userId: string) {
  const today = todayDate()
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) throw new AppError(404, 'Profile not found')
  const tasks = await prisma.task.findMany({
    where: { assigneeId: userId, deletedAt: null },
    select: taskSnapshot,
  })
  return { user: presentUser(user), stats: taskStats(tasks, today) }
}

export async function employeeHistory(userId: string, page: number, pageSize: number) {
  const where = { task: { assigneeId: userId, deletedAt: null } }
  const skip = (page - 1) * pageSize
  const [total, events] = await Promise.all([
    prisma.taskHistory.count({ where }),
    prisma.taskHistory.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      include: {
        changedBy: { select: { id: true, name: true, role: true } },
        task: { select: { id: true, serialNumber: true, issue: true, status: true } },
      },
    }),
  ])

  return {
    items: events.map((event) => ({
      id: event.id,
      actionType: event.actionType,
      oldValue: event.oldValue,
      newValue: event.newValue,
      note: event.note,
      createdAt: event.createdAt.toISOString(),
      changedBy: event.changedBy,
      task: event.task,
    })),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}
