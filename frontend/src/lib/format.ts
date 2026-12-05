import { format, parseISO } from 'date-fns'
import type { TaskStatus } from '@/types'

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return '—'
  return format(new Date(year, month - 1, day), 'dd MMM yyyy')
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return format(parseISO(value), 'dd MMM yyyy, HH:mm')
}

export function todayInputValue(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function statusLabel(status: TaskStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Pending'
    case 'IN_PROGRESS':
      return 'In Progress'
    case 'IN_REVIEW':
      return 'In Review'
    case 'COMPLETED':
      return 'Completed'
  }
}

export function historyLabel(actionType: string): string {
  switch (actionType) {
    case 'CREATED':
      return 'Task created'
    case 'ASSIGNED':
      return 'Assigned'
    case 'UPDATED':
      return 'Details updated'
    case 'ASSIGNEE_CHANGED':
      return 'Reassigned'
    case 'TARGET_DATE_CHANGED':
      return 'Target date changed'
    case 'DATE_CHANGED':
      return 'Task date changed'
    case 'STATUS_CHANGED':
      return 'Status changed'
    case 'REMARK_UPDATED':
      return 'Remark updated'
    case 'COMMENT_ADDED':
      return 'Remark added'
    case 'SUBMITTED_FOR_REVIEW':
      return 'Submitted for review'
    case 'APPROVED':
      return 'Approved'
    case 'CHANGES_REQUESTED':
      return 'Changes requested'
    case 'SOFT_DELETED':
      return 'Deleted'
    default:
      return 'Updated'
  }
}

export function percent(value: number): string {
  return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)}%`
}
