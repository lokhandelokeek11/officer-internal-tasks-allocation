import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, ClipboardList, Clock3, ListChecks, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorState, PageHeader, Pagination, StatCard, StatSkeleton } from '@/components/feedback'
import { TaskPanel } from '@/components/task-panel'
import { StatusBadge } from '@/components/ui/badge'
import { Field, Input, Select } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getData } from '@/lib/api'
import { formatDate, formatDateTime, historyLabel } from '@/lib/format'
import { usePageTitle } from '@/lib/use-page-title'
import type { EmployeeDashboard, HistoryItem, PageResult, Task, TaskDetail } from '@/types'

export function EmployeeDashboardPage() {
  usePageTitle('My dashboard')
  const query = useQuery({
    queryKey: ['employee', 'dashboard'],
    queryFn: () => getData<EmployeeDashboard>('/employee/dashboard'),
  })
  const data = query.data

  return (
    <div>
      <PageHeader title="My dashboard" description="Only tasks assigned to you are included." />
      {query.isLoading ? <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <StatSkeleton key={index} />)}</div> : null}
      {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <StatCard label="Total assigned" value={data.kpis.total} icon={ClipboardList} tone="bg-slate-100 text-slate-700" />
            <StatCard label="Pending" value={data.kpis.pending} icon={Clock3} tone="bg-amber-50 text-amber-700" />
            <StatCard label="In progress" value={data.kpis.inProgress} icon={Timer} tone="bg-blue-50 text-blue-700" />
            <StatCard label="In review" value={data.kpis.inReview} icon={ListChecks} tone="bg-violet-50 text-violet-700" />
            <StatCard label="Completed" value={data.kpis.completed} icon={CheckCircle2} tone="bg-green-50 text-green-700" />
          </div>
          {data.kpis.overdue > 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertTriangle className="h-4 w-4" />
              {data.kpis.overdue} assigned task{data.kpis.overdue === 1 ? ' is' : 's are'} past the target date.
            </div>
          ) : null}
          <div className="grid gap-6 xl:grid-cols-2">
            <MiniList title="Upcoming deadlines" tasks={data.upcoming} empty="No upcoming deadlines." />
            <MiniList title="Overdue" tasks={data.overdueTasks} empty="You have no overdue tasks." />
            <MiniList title="Recently assigned" tasks={data.recentAssigned} empty="Nothing has been assigned yet." />
            <MiniList title="Recent updates" tasks={data.recentUpdates} empty="Updates will appear here." />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function MiniList({ title, tasks, empty }: { title: string; tasks: Task[]; empty: string }) {
  return (
    <div className="rounded-xl border border-border bg-card shadow-sm">
      <h2 className="border-b border-border px-4 py-3 text-base font-semibold">{title}</h2>
      {tasks.length === 0 ? <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p> : (
        <ul>
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-col items-start gap-2 border-b border-border px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <Link to={`/employee/tasks/${task.id}`} className="break-words text-sm font-medium text-primary hover:underline">
                  #{task.serialNumber} {task.issue}
                </Link>
                <p className="text-xs text-muted-foreground">Target {formatDate(task.targetDate)}</p>
              </div>
              <StatusBadge status={task.status} overdue={task.isOverdue} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function EmployeeTasksPage() {
  usePageTitle('My tasks')
  const [params, setParams] = useSearchParams()
  const search = params.get('search') ?? ''
  const [searchInput, setSearchInput] = useState(search)
  useEffect(() => setSearchInput(search), [search])
  useEffect(() => {
    const handle = window.setTimeout(() => {
      const current = params.get('search') ?? ''
      const next = searchInput.trim()
      if (current === next) return
      const updated = new URLSearchParams(params)
      if (next) updated.set('search', next)
      else updated.delete('search')
      updated.delete('page')
      setParams(updated)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [searchInput, params, setParams])

  const status = params.get('status') ?? ''
  const page = Number(params.get('page') || '1')
  const queryParams = {
    page,
    pageSize: 10,
    search: search || undefined,
    sortBy: (params.get('sort') || 'targetDate:asc').split(':')[0],
    sortDir: (params.get('sort') || 'targetDate:asc').split(':')[1],
    status: status && status !== 'OVERDUE' ? status : undefined,
    view: status === 'OVERDUE' ? 'overdue' : undefined,
  }
  const tasks = useQuery({
    queryKey: ['employee', 'tasks', queryParams],
    queryFn: () => getData<PageResult<Task>>('/employee/tasks', queryParams),
  })

  function update(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    if (key !== 'page') updated.delete('page')
    setParams(updated)
  }

  return (
    <div>
      <PageHeader title="My tasks" description="You can start work, submit it for review, and add remarks. Assignment details stay with the administrator." />
      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <Field label="Search"><Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search your tasks" /></Field>
        <Field label="Status">
          <Select value={status} onChange={(event) => update('status', event.target.value)}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="IN_REVIEW">In review</option>
            <option value="COMPLETED">Completed</option>
            <option value="OVERDUE">Overdue</option>
          </Select>
        </Field>
        <Field label="Sort by target date">
          <Select value={params.get('sort') ?? 'targetDate:asc'} onChange={(event) => update('sort', event.target.value)}>
            <option value="targetDate:asc">Soonest target</option>
            <option value="targetDate:desc">Latest target</option>
            <option value="createdAt:desc">Newest assigned</option>
          </Select>
        </Field>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {tasks.isLoading ? <div className="space-y-3 p-4">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-10" />)}</div> : null}
        {tasks.isError ? <div className="p-4"><ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} /></div> : null}
        {tasks.data && tasks.data.items.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No tasks" description="When a task is assigned to you, it will appear here." />
        ) : null}
        {tasks.data && tasks.data.items.length > 0 ? (
          <>
            <ul className="divide-y divide-border md:hidden">
              {tasks.data.items.map((task) => (
                <li key={task.id}>
                  <Link to={`/employee/tasks/${task.id}`} className="block space-y-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">#{task.serialNumber} · {formatDate(task.date)}</p>
                        <p className="mt-1 text-sm font-medium">{task.issue}</p>
                      </div>
                      <StatusBadge status={task.status} overdue={task.isOverdue} />
                    </div>
                    <p className="line-clamp-2 text-sm text-slate-600">{task.action || 'No action yet'}</p>
                    <p className={`text-xs ${task.isOverdue ? 'font-medium text-red-600' : 'text-muted-foreground'}`}>Target {formatDate(task.targetDate)}</p>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Sr. No.</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.data.items.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>{task.serialNumber}</TableCell>
                    <TableCell>{formatDate(task.date)}</TableCell>
                    <TableCell className="font-medium">{task.issue}</TableCell>
                    <TableCell className="max-w-72"><span className="line-clamp-2">{task.action || '—'}</span></TableCell>
                    <TableCell className={task.isOverdue ? 'font-medium text-red-600' : ''}>{formatDate(task.targetDate)}</TableCell>
                    <TableCell><StatusBadge status={task.status} overdue={task.isOverdue} /></TableCell>
                    <TableCell><Link to={`/employee/tasks/${task.id}`} className="text-sm font-medium text-primary">Open</Link></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <Pagination page={tasks.data.page} totalPages={tasks.data.totalPages} total={tasks.data.total} pageSize={tasks.data.pageSize} onPageChange={(next) => update('page', String(next))} />
          </>
        ) : null}
      </div>
    </div>
  )
}

export function EmployeeTaskDetailPage() {
  const { id } = useParams()
  usePageTitle('Task')
  const task = useQuery({
    queryKey: ['employee', 'task', id],
    queryFn: () => getData<TaskDetail>(`/employee/tasks/${id}`),
    enabled: Boolean(id),
  })
  return (
    <div>
      <PageHeader title={task.data ? `Task #${task.data.serialNumber}` : 'Task'} description="Write the action you took. Add a remark only if you need one, then submit for review." />
      {task.isLoading ? <Skeleton className="h-80" /> : null}
      {task.isError ? <ErrorState error={task.error} onRetry={() => void task.refetch()} /> : null}
      {task.data ? <TaskPanel task={task.data} role="EMPLOYEE" /> : null}
    </div>
  )
}

export function EmployeeHistoryPage() {
  usePageTitle('My history')
  const [page, setPage] = useState(1)
  const history = useQuery({
    queryKey: ['employee', 'history', page],
    queryFn: () => getData<PageResult<HistoryItem>>('/employee/history', { page, pageSize: 20 }),
  })
  return (
    <div>
      <PageHeader title="My history" description="Every change recorded on tasks assigned to you." />
      <div className="rounded-xl border border-border bg-card shadow-sm">
        {history.isLoading ? <div className="space-y-3 p-4">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-12" />)}</div> : null}
        {history.isError ? <div className="p-4"><ErrorState error={history.error} onRetry={() => void history.refetch()} /></div> : null}
        {history.data && history.data.items.length === 0 ? <EmptyState icon={ClipboardList} title="No activity yet" description="History starts when a task is assigned to you." /> : null}
        {history.data && history.data.items.length > 0 ? (
          <>
            <ol className="divide-y divide-border">
              {history.data.items.map((event) => (
                <li key={event.id} className="px-4 py-3">
                  <p className="text-sm font-medium">{historyLabel(event.actionType)}</p>
                  <p className="text-sm text-slate-600">
                    <Link to={`/employee/tasks/${event.task.id}`} className="break-words text-primary">#{event.task.serialNumber} {event.task.issue}</Link>
                  </p>
                  <p className="text-xs text-muted-foreground">{event.changedBy.name} · {formatDateTime(event.createdAt)}</p>
                </li>
              ))}
            </ol>
            <Pagination page={history.data.page} totalPages={history.data.totalPages} total={history.data.total} pageSize={history.data.pageSize} onPageChange={setPage} />
          </>
        ) : null}
      </div>
    </div>
  )
}
