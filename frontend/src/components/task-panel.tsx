import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, Select, Textarea } from '@/components/ui/input'
import { api, getErrorMessage } from '@/lib/api'
import { formatDate, formatDateTime, historyLabel, statusLabel } from '@/lib/format'
import type { EmployeeOption, Role, TaskDetail } from '@/types'

const steps = ['PENDING', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED'] as const

export function TaskPanel({
  task,
  role,
  employees = [],
}: {
  task: TaskDetail
  role: Role
  employees?: EmployeeOption[]
}) {
  const queryClient = useQueryClient()
  const [remark, setRemark] = useState('')
  const [actionText, setActionText] = useState(task.action)
  const [workRemark, setWorkRemark] = useState(task.remark ?? '')
  const [actionError, setActionError] = useState('')
  const [review, setReview] = useState<'approve' | 'request_changes' | null>(null)
  const [note, setNote] = useState('')
  const [reassignOpen, setReassignOpen] = useState(false)
  const [assigneeId, setAssigneeId] = useState(task.assignee?.id ?? '')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const base = role === 'ADMIN' ? '/admin' : '/employee'

  async function refresh() {
    await queryClient.invalidateQueries()
  }

  const comment = useMutation({
    mutationFn: async () => {
      await api.post(`${base}/tasks/${task.id}/comments`, { comment: remark.trim() })
    },
    onSuccess: async () => {
      setRemark('')
      toast.success('Remark added')
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const work = useMutation({
    mutationFn: async () => {
      await api.put(`/employee/tasks/${task.id}/work`, {
        action: actionText.trim(),
        remark: workRemark.trim() || undefined,
      })
    },
    onSuccess: async () => {
      toast.success('Saved')
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const status = useMutation({
    mutationFn: async (action: 'start' | 'submit') => {
      await api.patch(`/employee/tasks/${task.id}/status`, { action })
    },
    onSuccess: async (_data, action) => {
      toast.success(action === 'start' ? 'Task started' : 'Submitted for review')
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const reviewMutation = useMutation({
    mutationFn: async () => {
      await api.patch(`/admin/tasks/${task.id}/review`, { action: review, note: note.trim() })
    },
    onSuccess: async () => {
      toast.success(review === 'approve' ? 'Task approved' : 'Sent back for correction')
      setReview(null)
      setNote('')
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const reassign = useMutation({
    mutationFn: async () => {
      await api.put(`/admin/tasks/${task.id}`, { assigneeId })
    },
    onSuccess: async () => {
      toast.success('Task reassigned')
      setReassignOpen(false)
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const remove = useMutation({
    mutationFn: async () => {
      await api.delete(`/admin/tasks/${task.id}`)
    },
    onSuccess: async () => {
      toast.success('Task deleted')
      window.location.assign('/admin/tasks')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const current = steps.indexOf(task.status)
  const canWrite = role === 'EMPLOYEE' && (task.status === 'PENDING' || task.status === 'IN_PROGRESS')

  async function submitForReview() {
    if (!actionText.trim()) {
      setActionError('Write the action you took')
      return
    }
    setActionError('')
    try {
      await api.put(`/employee/tasks/${task.id}/work`, {
        action: actionText.trim(),
        remark: workRemark.trim() || undefined,
      })
      status.mutate('submit')
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Task #{task.serialNumber}</p>
              <CardTitle className="mt-1 break-words text-xl">{task.issue}</CardTitle>
            </div>
            <StatusBadge status={task.status} overdue={task.isOverdue} />
          </CardHeader>
          <CardContent className="space-y-5">
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {steps.map((step, index) => (
                <li
                  key={step}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${index <= current ? 'border-primary/30 bg-accent text-primary' : 'border-border text-muted-foreground'}`}
                >
                  {index + 1}. {statusLabel(step)}
                </li>
              ))}
            </ol>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Info label="Assignee" value={task.assignee?.name ?? '—'} />
              <Info label="Created by" value={task.createdBy?.name ?? '—'} />
              <Info label="Task date" value={formatDate(task.date)} />
              <Info label="Target date" value={formatDate(task.targetDate)} />
              <Info label="Completed" value={task.completedAt ? formatDateTime(task.completedAt) : '—'} />
              <Info label="Last update" value={formatDateTime(task.updatedAt)} />
            </dl>
            {canWrite ? (
              <div className="space-y-4">
                <Field label="Action" htmlFor="work-action" hint="Required before you submit this task." error={actionError}>
                  <Textarea
                    id="work-action"
                    className="min-h-36"
                    value={actionText}
                    onChange={(event) => {
                      setActionText(event.target.value)
                      if (actionError) setActionError('')
                    }}
                  />
                </Field>
                <Field label="Remark" htmlFor="work-remark" hint="Optional.">
                  <Textarea
                    id="work-remark"
                    className="min-h-24"
                    value={workRemark}
                    onChange={(event) => setWorkRemark(event.target.value)}
                  />
                </Field>
                <Button
                  variant="outline"
                  loading={work.isPending}
                  onClick={() => {
                    if (!actionText.trim()) {
                      setActionError('Write the action you took')
                      return
                    }
                    work.mutate()
                  }}
                >
                  Save
                </Button>
              </div>
            ) : (
              <>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Action</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{task.action || 'The employee has not written an action yet.'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Remark</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{task.remark || 'No remark.'}</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Remarks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {task.comments.length === 0 ? <p className="text-sm text-muted-foreground">No remarks yet.</p> : null}
            <ul className="space-y-3">
              {task.comments.map((comment) => (
                <li key={comment.id} className="rounded-lg border border-border px-3 py-2">
                  <p className="text-sm font-medium">
                    {comment.user.name}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {comment.user.role === 'ADMIN' ? 'Admin' : 'Employee'} · {formatDateTime(comment.createdAt)}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{comment.comment}</p>
                </li>
              ))}
            </ul>
            <Field label="Add a remark" htmlFor="remark">
              <Textarea id="remark" value={remark} onChange={(event) => setRemark(event.target.value)} placeholder="Write an update" />
            </Field>
            <Button disabled={!remark.trim()} loading={comment.isPending} onClick={() => comment.mutate()}>
              Add remark
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {role === 'EMPLOYEE' && task.status === 'PENDING' ? (
              <Button loading={status.isPending} onClick={() => status.mutate('start')}>
                Start task
              </Button>
            ) : null}
            {role === 'EMPLOYEE' && task.status === 'IN_PROGRESS' ? (
              <Button loading={status.isPending} onClick={() => void submitForReview()}>
                Submit for review
              </Button>
            ) : null}
            {role === 'EMPLOYEE' && (task.status === 'IN_REVIEW' || task.status === 'COMPLETED') ? (
              <p className="text-sm text-muted-foreground">
                {task.status === 'IN_REVIEW'
                  ? 'Waiting for Kishor to approve this task or send it back.'
                  : 'This task is complete. Only an administrator can reopen the workflow.'}
              </p>
            ) : null}
            {role === 'ADMIN' && task.status === 'IN_REVIEW' ? (
              <>
                <Button onClick={() => { setReview('approve'); setNote('') }}>Approve</Button>
                <Button variant="outline" onClick={() => { setReview('request_changes'); setNote('') }}>
                  Request changes
                </Button>
              </>
            ) : null}
            {role === 'ADMIN' ? (
              <>
                <Button variant="outline" asChild>
                  <Link to={`/admin/tasks/${task.id}/edit`}>Edit task</Link>
                </Button>
                <Button variant="outline" onClick={() => { setAssigneeId(task.assignee?.id ?? ''); setReassignOpen(true) }}>
                  Reassign
                </Button>
                <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                  Delete task
                </Button>
              </>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4 border-l border-border pl-4">
              {task.history.map((event) => (
                <li key={event.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                  <p className="text-sm font-medium">{historyLabel(event.actionType)}</p>
                  <p className="text-xs text-muted-foreground">
                    {event.changedBy.name} · {formatDateTime(event.createdAt)}
                  </p>
                  {event.oldValue || event.newValue ? (
                    <p className="mt-1 break-words text-sm text-slate-600">
                      {event.oldValue ? <span>{event.oldValue}</span> : null}
                      {event.oldValue && event.newValue ? ' → ' : null}
                      {event.newValue ? <span>{event.newValue}</span> : null}
                    </p>
                  ) : null}
                  {event.note ? <p className="mt-1 text-sm text-slate-600">{event.note}</p> : null}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <Dialog open={review !== null} onOpenChange={(open) => !open && setReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{review === 'approve' ? 'Approve task' : 'Request changes'}</DialogTitle>
            <DialogDescription>
              {review === 'approve'
                ? 'This marks the task completed and records the completion time.'
                : 'The task returns to In Progress so the employee can correct it.'}
            </DialogDescription>
          </DialogHeader>
          <Field label="Note" htmlFor="review-note" hint="Optional. Saved as a remark and in the activity history.">
            <Textarea id="review-note" value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReview(null)}>Cancel</Button>
            <Button loading={reviewMutation.isPending} onClick={() => reviewMutation.mutate()}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={reassignOpen} onOpenChange={setReassignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reassign task</DialogTitle>
            <DialogDescription>The new assignee must be an active employee.</DialogDescription>
          </DialogHeader>
          <Field label="Employee" htmlFor="reassign">
            <Select id="reassign" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
              <option value="">Select an employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.name}</option>
              ))}
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReassignOpen(false)}>Cancel</Button>
            <Button disabled={!assigneeId || assigneeId === task.assignee?.id} loading={reassign.isPending} onClick={() => reassign.mutate()}>
              Reassign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this task?</DialogTitle>
            <DialogDescription>
              The task leaves active lists and reports. Its history stays in the database.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" loading={remove.isPending} onClick={() => remove.mutate()}>
              Delete task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  )
}
