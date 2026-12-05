import type { Role, TaskStatus } from '@prisma/client'
import { formatDateOnly } from './dates'

export type UserRecord = {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export function presentUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }
}

type TaskRelations = {
  id: string
  serialNumber: number
  date: Date
  issue: string
  action: string
  targetDate: Date
  status: TaskStatus
  remark: string | null
  completedAt: Date | null
  createdAt: Date
  updatedAt: Date
  assignee?: { id: string; name: string; email: string } | null
  createdBy?: { id: string; name: string } | null
  comments?: Array<{ comment: string }>
}

export function isTaskOverdue(status: TaskStatus, targetDate: Date, today: Date): boolean {
  return status !== 'COMPLETED' && targetDate.getTime() < today.getTime()
}

export function presentTask(task: TaskRelations, today: Date) {
  return {
    id: task.id,
    serialNumber: task.serialNumber,
    date: formatDateOnly(task.date),
    issue: task.issue,
    action: task.action,
    targetDate: formatDateOnly(task.targetDate),
    status: task.status,
    remark: task.remark,
    latestComment: task.comments?.[0]?.comment ?? null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    isOverdue: isTaskOverdue(task.status, task.targetDate, today),
    assignee: task.assignee
      ? { id: task.assignee.id, name: task.assignee.name, email: task.assignee.email }
      : null,
    createdBy: task.createdBy ? { id: task.createdBy.id, name: task.createdBy.name } : null,
  }
}

export function taskStats(
  tasks: Array<{ status: TaskStatus; targetDate: Date }>,
  today: Date,
) {
  let completed = 0
  let pending = 0
  let inProgress = 0
  let inReview = 0
  let overdue = 0

  for (const task of tasks) {
    if (task.status === 'COMPLETED') completed += 1
    else if (task.status === 'PENDING') pending += 1
    else if (task.status === 'IN_PROGRESS') inProgress += 1
    else if (task.status === 'IN_REVIEW') inReview += 1
    if (isTaskOverdue(task.status, task.targetDate, today)) overdue += 1
  }

  const total = tasks.length
  const completionPercentage = total === 0 ? 0 : Math.round((completed / total) * 1000) / 10

  return { total, completed, pending, inProgress, inReview, overdue, completionPercentage }
}
