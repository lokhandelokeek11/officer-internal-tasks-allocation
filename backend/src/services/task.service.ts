import type { Prisma, TaskStatus } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { AppError } from '../lib/errors'
import { formatDateOnly, parseDateOnly, todayDate } from '../lib/dates'
import { presentTask } from '../lib/presenters'
import type { AuthUser } from '../types/express'

const listInclude = {
  assignee: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true } },
  comments: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: { comment: true },
  },
} satisfies Prisma.TaskInclude

const detailInclude = {
  assignee: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true } },
  comments: {
    orderBy: { createdAt: 'asc' as const },
    include: { user: { select: { id: true, name: true, role: true } } },
  },
  history: {
    orderBy: { createdAt: 'asc' as const },
    include: { changedBy: { select: { id: true, name: true, role: true } } },
  },
} satisfies Prisma.TaskInclude

export type TaskListQuery = {
  page: number
  pageSize: number
  search?: string
  status?: TaskStatus
  assigneeId?: string
  dateFrom?: string
  dateTo?: string
  targetFrom?: string
  targetTo?: string
  sortBy: 'targetDate' | 'createdAt' | 'date' | 'serialNumber'
  sortDir: 'asc' | 'desc'
  view?: 'overdue'
}

function assertDateOrder(from?: string, to?: string, label = 'date') {
  if (from && to && from > to) {
    throw new AppError(400, `The ${label} start cannot be after the end date`)
  }
}

function buildWhere(query: TaskListQuery, today: Date, scopeAssigneeId?: string): Prisma.TaskWhereInput {
  assertDateOrder(query.dateFrom, query.dateTo, 'task date')
  assertDateOrder(query.targetFrom, query.targetTo, 'target date')

  const where: Prisma.TaskWhereInput = { deletedAt: null }

  if (scopeAssigneeId) where.assigneeId = scopeAssigneeId
  else if (query.assigneeId) where.assigneeId = query.assigneeId

  if (query.view === 'overdue') {
    where.status = { not: 'COMPLETED' }
    where.targetDate = { lt: today }
  } else if (query.status) {
    where.status = query.status
  }

  if (query.dateFrom || query.dateTo) {
    where.date = {
      ...(query.dateFrom ? { gte: parseDateOnly(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: parseDateOnly(query.dateTo) } : {}),
    }
  }

  if (query.view !== 'overdue' && (query.targetFrom || query.targetTo)) {
    where.targetDate = {
      ...(query.targetFrom ? { gte: parseDateOnly(query.targetFrom) } : {}),
      ...(query.targetTo ? { lte: parseDateOnly(query.targetTo) } : {}),
    }
  }

  if (query.search) {
    const search = query.search.trim()
    const or: Prisma.TaskWhereInput[] = [
      { issue: { contains: search, mode: 'insensitive' } },
      { action: { contains: search, mode: 'insensitive' } },
      { remark: { contains: search, mode: 'insensitive' } },
      { assignee: { name: { contains: search, mode: 'insensitive' } } },
    ]
    if (/^\d+$/.test(search)) {
      const serial = Number(search)
      if (Number.isSafeInteger(serial)) or.push({ serialNumber: serial })
    }
    where.OR = or
  }

  return where
}

export async function listTasks(query: TaskListQuery, scopeAssigneeId?: string) {
  const today = todayDate()
  const where = buildWhere(query, today, scopeAssigneeId)
  const skip = (query.page - 1) * query.pageSize

  const [total, tasks] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.findMany({
      where,
      include: listInclude,
      orderBy: { [query.sortBy]: query.sortDir },
      skip,
      take: query.pageSize,
    }),
  ])

  return {
    items: tasks.map((task) => presentTask(task, today)),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  }
}

function presentDetail(
  task: Prisma.TaskGetPayload<{ include: typeof detailInclude }>,
  today: Date,
) {
  const latest = task.comments[task.comments.length - 1]
  return {
    ...presentTask(task, today),
    latestComment: latest?.comment ?? null,
    comments: task.comments.map((comment) => ({
      id: comment.id,
      comment: comment.comment,
      createdAt: comment.createdAt.toISOString(),
      user: comment.user,
    })),
    history: task.history.map((event) => ({
      id: event.id,
      actionType: event.actionType,
      oldValue: event.oldValue,
      newValue: event.newValue,
      note: event.note,
      createdAt: event.createdAt.toISOString(),
      changedBy: event.changedBy,
    })),
  }
}

export async function getTask(id: string, user: AuthUser) {
  const today = todayDate()
  const task = await prisma.task.findFirst({
    where: {
      id,
      deletedAt: null,
      ...(user.role === 'EMPLOYEE' ? { assigneeId: user.id } : {}),
    },
    include: detailInclude,
  })
  if (!task) throw new AppError(404, 'Task not found')
  return presentDetail(task, today)
}

async function activeEmployee(tx: Prisma.TransactionClient, assigneeId: string) {
  const employee = await tx.user.findFirst({
    where: { id: assigneeId, role: 'EMPLOYEE', isActive: true },
    select: { id: true, name: true },
  })
  if (!employee) throw new AppError(400, 'Select an active employee')
  return employee
}

async function nextSerialNumber(tx: Prisma.TransactionClient): Promise<number> {
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "SerialCounter" ("id", "value")
    VALUES ('task', 1)
    ON CONFLICT ("id") DO UPDATE SET "value" = "SerialCounter"."value" + 1
    RETURNING "value"
  `
  const value = rows[0]?.value
  if (!value) throw new AppError(500, 'Could not allocate a task number')
  return Number(value)
}

export async function createTask(
  input: {
    date: string
    issue: string
    assigneeId: string
    targetDate: string
  },
  createdById: string,
) {
  const today = todayDate()
  const task = await prisma.$transaction(async (tx) => {
    const assignee = await activeEmployee(tx, input.assigneeId)
    const serialNumber = await nextSerialNumber(tx)
    const created = await tx.task.create({
      data: {
        serialNumber,
        date: parseDateOnly(input.date),
        issue: input.issue.trim(),
        action: '',
        assigneeId: assignee.id,
        createdById,
        targetDate: parseDateOnly(input.targetDate),
        status: 'PENDING',
        remark: null,
      },
      include: detailInclude,
    })
    await tx.taskHistory.createMany({
      data: [
        {
          taskId: created.id,
          changedById: createdById,
          actionType: 'CREATED',
          newValue: created.issue,
          note: 'Task created',
        },
        {
          taskId: created.id,
          changedById: createdById,
          actionType: 'ASSIGNED',
          newValue: assignee.name,
          note: 'Initial assignment',
        },
      ],
    })
    return tx.task.findFirstOrThrow({ where: { id: created.id }, include: detailInclude })
  })

  return presentDetail(task, today)
}

type TaskUpdate = {
  date?: string
  issue?: string
  assigneeId?: string
  action?: string
  targetDate?: string
  remark?: string | null
}

export async function updateTask(id: string, input: TaskUpdate, actorId: string) {
  const today = todayDate()
  const task = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id, deletedAt: null },
      include: { assignee: { select: { id: true, name: true } } },
    })
    if (!existing) throw new AppError(404, 'Task not found')

    const finalDate = input.date ? parseDateOnly(input.date) : existing.date
    const finalTarget = input.targetDate ? parseDateOnly(input.targetDate) : existing.targetDate
    if (finalTarget.getTime() < finalDate.getTime()) {
      throw new AppError(400, 'Target date cannot be earlier than the task date')
    }

    const data: Prisma.TaskUpdateInput = {}
    const history: Prisma.TaskHistoryCreateManyInput[] = []

    if (input.issue !== undefined && input.issue.trim() !== existing.issue) {
      data.issue = input.issue.trim()
      history.push({
        taskId: id,
        changedById: actorId,
        actionType: 'UPDATED',
        oldValue: existing.issue,
        newValue: input.issue.trim(),
        note: 'Issue',
      })
    }

    if (input.action !== undefined && input.action.trim() !== existing.action) {
      data.action = input.action.trim()
      history.push({
        taskId: id,
        changedById: actorId,
        actionType: 'UPDATED',
        oldValue: existing.action,
        newValue: input.action.trim(),
        note: 'Action',
      })
    }

    if (input.date !== undefined && parseDateOnly(input.date).getTime() !== existing.date.getTime()) {
      data.date = parseDateOnly(input.date)
      history.push({
        taskId: id,
        changedById: actorId,
        actionType: 'DATE_CHANGED',
        oldValue: formatDateOnly(existing.date),
        newValue: input.date,
        note: 'Task date',
      })
    }

    if (
      input.targetDate !== undefined &&
      parseDateOnly(input.targetDate).getTime() !== existing.targetDate.getTime()
    ) {
      data.targetDate = parseDateOnly(input.targetDate)
      history.push({
        taskId: id,
        changedById: actorId,
        actionType: 'TARGET_DATE_CHANGED',
        oldValue: formatDateOnly(existing.targetDate),
        newValue: input.targetDate,
        note: 'Target date',
      })
    }

    if (input.remark !== undefined) {
      const nextRemark = input.remark?.trim() ? input.remark.trim() : null
      if (nextRemark !== existing.remark) {
        data.remark = nextRemark
        history.push({
          taskId: id,
          changedById: actorId,
          actionType: 'REMARK_UPDATED',
          oldValue: existing.remark,
          newValue: nextRemark,
          note: 'Remark',
        })
      }
    }

    if (input.assigneeId !== undefined && input.assigneeId !== existing.assigneeId) {
      const assignee = await activeEmployee(tx, input.assigneeId)
      data.assignee = { connect: { id: assignee.id } }
      history.push({
        taskId: id,
        changedById: actorId,
        actionType: 'ASSIGNEE_CHANGED',
        oldValue: existing.assignee.name,
        newValue: assignee.name,
        note: 'Task reassigned',
      })
    }

    if (history.length === 0) {
      throw new AppError(400, 'No changes to save')
    }

    await tx.task.update({ where: { id }, data })
    await tx.taskHistory.createMany({ data: history })
    return tx.task.findFirstOrThrow({ where: { id }, include: detailInclude })
  })

  return presentDetail(task, today)
}

export async function softDeleteTask(id: string, actorId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({ where: { id, deletedAt: null }, select: { id: true } })
    if (!existing) throw new AppError(404, 'Task not found')
    await tx.task.update({ where: { id }, data: { deletedAt: new Date() } })
    await tx.taskHistory.create({
      data: {
        taskId: id,
        changedById: actorId,
        actionType: 'SOFT_DELETED',
        note: 'Task deleted',
      },
    })
  })
}

export async function recordEmployeeWork(
  taskId: string,
  userId: string,
  input: { action: string; remark?: string },
) {
  const today = todayDate()
  const task = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id: taskId, deletedAt: null, assigneeId: userId },
    })
    if (!existing) throw new AppError(404, 'Task not found')
    if (existing.status !== 'PENDING' && existing.status !== 'IN_PROGRESS') {
      throw new AppError(409, 'Action and remark can be changed only while the task is pending or in progress')
    }

    const action = input.action.trim()
    const remark = input.remark?.trim() ? input.remark.trim() : null
    const history: Prisma.TaskHistoryCreateManyInput[] = []
    const data: Prisma.TaskUpdateInput = {}

    if (action !== existing.action) {
      data.action = action
      history.push({
        taskId,
        changedById: userId,
        actionType: 'UPDATED',
        oldValue: existing.action || null,
        newValue: action,
        note: 'Action',
      })
    }
    if (remark !== existing.remark) {
      data.remark = remark
      history.push({
        taskId,
        changedById: userId,
        actionType: 'REMARK_UPDATED',
        oldValue: existing.remark,
        newValue: remark,
        note: 'Remark',
      })
    }

    if (history.length > 0) {
      await tx.task.update({ where: { id: taskId }, data })
      await tx.taskHistory.createMany({ data: history })
    }
    return tx.task.findFirstOrThrow({ where: { id: taskId }, include: detailInclude })
  })

  return presentDetail(task, today)
}

export async function changeEmployeeStatus(taskId: string, userId: string, action: 'start' | 'submit') {
  const today = todayDate()
  const task = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id: taskId, deletedAt: null, assigneeId: userId },
    })
    if (!existing) throw new AppError(404, 'Task not found')

    const expected: TaskStatus = action === 'start' ? 'PENDING' : 'IN_PROGRESS'
    const next: TaskStatus = action === 'start' ? 'IN_PROGRESS' : 'IN_REVIEW'
    if (existing.status !== expected) {
      throw new AppError(
        409,
        action === 'start'
          ? 'Only pending tasks can be started'
          : 'Only in-progress tasks can be submitted for review',
      )
    }
    if (action === 'submit' && !existing.action.trim()) {
      throw new AppError(400, 'Write the action you took before submitting for review')
    }

    await tx.task.update({ where: { id: taskId }, data: { status: next } })
    await tx.taskHistory.create({
      data: {
        taskId,
        changedById: userId,
        actionType: action === 'start' ? 'STATUS_CHANGED' : 'SUBMITTED_FOR_REVIEW',
        oldValue: expected,
        newValue: next,
        note: action === 'start' ? 'Employee started the task' : 'Submitted for review',
      },
    })
    return tx.task.findFirstOrThrow({ where: { id: taskId }, include: detailInclude })
  })

  return presentDetail(task, today)
}

export async function reviewTask(
  taskId: string,
  actorId: string,
  action: 'approve' | 'request_changes',
  note?: string,
) {
  const today = todayDate()
  const task = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({ where: { id: taskId, deletedAt: null } })
    if (!existing) throw new AppError(404, 'Task not found')
    if (existing.status !== 'IN_REVIEW') {
      throw new AppError(409, 'Only tasks in review can be approved or returned')
    }

    const trimmedNote = note?.trim() ? note.trim() : null
    if (action === 'approve') {
      await tx.task.update({
        where: { id: taskId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      })
      await tx.taskHistory.create({
        data: {
          taskId,
          changedById: actorId,
          actionType: 'APPROVED',
          oldValue: 'IN_REVIEW',
          newValue: 'COMPLETED',
          note: trimmedNote ?? 'Approved and marked completed',
        },
      })
    } else {
      await tx.task.update({
        where: { id: taskId },
        data: { status: 'IN_PROGRESS' },
      })
      await tx.taskHistory.create({
        data: {
          taskId,
          changedById: actorId,
          actionType: 'CHANGES_REQUESTED',
          oldValue: 'IN_REVIEW',
          newValue: 'IN_PROGRESS',
          note: trimmedNote ?? 'Returned for correction',
        },
      })
    }

    if (trimmedNote) {
      await tx.taskComment.create({
        data: { taskId, userId: actorId, comment: trimmedNote },
      })
    }

    return tx.task.findFirstOrThrow({ where: { id: taskId }, include: detailInclude })
  })

  return presentDetail(task, today)
}

export async function addComment(taskId: string, user: AuthUser, comment: string) {
  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: {
        id: taskId,
        deletedAt: null,
        ...(user.role === 'EMPLOYEE' ? { assigneeId: user.id } : {}),
      },
      select: { id: true },
    })
    if (!existing) throw new AppError(404, 'Task not found')

    const row = await tx.taskComment.create({
      data: { taskId, userId: user.id, comment },
      include: { user: { select: { id: true, name: true, role: true } } },
    })
    await tx.taskHistory.create({
      data: {
        taskId,
        changedById: user.id,
        actionType: 'COMMENT_ADDED',
        newValue: comment.slice(0, 500),
        note: user.role === 'ADMIN' ? 'Administrative remark' : 'Employee remark',
      },
    })
    return row
  })

  return {
    id: created.id,
    comment: created.comment,
    createdAt: created.createdAt.toISOString(),
    user: created.user,
  }
}
