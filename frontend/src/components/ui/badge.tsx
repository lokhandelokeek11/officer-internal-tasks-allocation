import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import type { TaskStatus } from '@/types'
import { statusLabel } from '@/lib/format'

const tones: Record<TaskStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-800 ring-blue-200',
  IN_REVIEW: 'bg-violet-50 text-violet-800 ring-violet-200',
  COMPLETED: 'bg-green-50 text-green-800 ring-green-200',
}

export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        className,
      )}
      {...props}
    />
  )
}

export function StatusBadge({ status, overdue = false }: { status: TaskStatus; overdue?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge className={tones[status]}>{statusLabel(status)}</Badge>
      {overdue ? <Badge className="bg-red-50 text-red-700 ring-red-200">Overdue</Badge> : null}
    </span>
  )
}
