import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, MoreHorizontal, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState, ErrorState, PageHeader, Pagination } from '@/components/feedback'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { api, getData, getErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { usePageTitle } from '@/lib/use-page-title'
import type { EmployeeOption, EmployeeRow, PageResult, Task } from '@/types'

export function AdminTasksPage() {
  usePageTitle('All tasks')
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const search = params.get('search') ?? ''
  const [searchInput, setSearchInput] = useState(search)
  const [reassign, setReassign] = useState<Task | null>(null)
  const [assigneeId, setAssigneeId] = useState('')
  const [remove, setRemove] = useState<Task | null>(null)
  const [showFilters, setShowFilters] = useState(() => window.matchMedia('(min-width: 768px)').matches)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)')
    const onChange = () => {
      if (media.matches) setShowFilters(true)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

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

  const page = Number(params.get('page') || '1')
  const status = params.get('status') ?? ''
  const queryParams = {
    page,
    pageSize: 10,
    search: search || undefined,
    assigneeId: params.get('assigneeId') || undefined,
    dateFrom: params.get('dateFrom') || undefined,
    dateTo: params.get('dateTo') || undefined,
    targetFrom: params.get('targetFrom') || undefined,
    targetTo: params.get('targetTo') || undefined,
    sortBy: (params.get('sort') || 'createdAt:desc').split(':')[0],
    sortDir: (params.get('sort') || 'createdAt:desc').split(':')[1],
    status: status && status !== 'OVERDUE' ? status : undefined,
    view: status === 'OVERDUE' ? 'overdue' : undefined,
  }

  const tasks = useQuery({
    queryKey: ['admin', 'tasks', queryParams],
    queryFn: () => getData<PageResult<Task>>('/admin/tasks', queryParams),
  })
  const employees = useQuery({
    queryKey: ['admin', 'employee-options'],
    queryFn: () => getData<{ items: EmployeeOption[] }>('/admin/employees', { purpose: 'options' }),
  })
  const directory = useQuery({
    queryKey: ['admin', 'employees', 'directory'],
    queryFn: () => getData<PageResult<EmployeeRow>>('/admin/employees', { page: 1, pageSize: 100 }),
  })

  function update(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    if (key !== 'page') updated.delete('page')
    setParams(updated)
  }

  const reassignMutation = useMutation({
    mutationFn: async () => {
      if (!reassign) return
      await api.put(`/admin/tasks/${reassign.id}`, { assigneeId })
    },
    onSuccess: async () => {
      toast.success('Task reassigned')
      setReassign(null)
      await queryClient.invalidateQueries()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!remove) return
      await api.delete(`/admin/tasks/${remove.id}`)
    },
    onSuccess: async () => {
      toast.success('Task deleted')
      setRemove(null)
      await queryClient.invalidateQueries()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const filtersActive = ['search', 'status', 'assigneeId', 'dateFrom', 'dateTo', 'targetFrom', 'targetTo', 'sort'].some((key) => params.get(key))

  return (
    <div>
      <PageHeader
        title="All tasks"
        description="Search, filter, reassign, and review every office task."
        actions={<Button asChild><Link to="/admin/tasks/create"><Plus className="h-4 w-4" />Create task</Link></Button>}
      />
      <div className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <button
          type="button"
          className="flex min-h-12 w-full items-center justify-between px-4 text-left text-sm font-medium md:hidden"
          onClick={() => setShowFilters((value) => !value)}
        >
          {showFilters ? 'Hide filters' : 'Show filters'}
          {filtersActive ? <span className="text-xs font-medium text-primary">Active</span> : null}
        </button>
      <div className={`${showFilters ? 'grid' : 'hidden md:grid'} gap-3 border-t border-border p-4 md:grid-cols-2 md:border-t-0 xl:grid-cols-4`}>
        <Field label="Search">
          <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Issue, action, assignee, or number" />
        </Field>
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
        <Field label="Employee">
          <Select value={params.get('assigneeId') ?? ''} onChange={(event) => update('assigneeId', event.target.value)}>
            <option value="">All employees</option>
            {directory.data?.items.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}{employee.isActive ? '' : ' (inactive)'}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sort">
          <Select value={params.get('sort') ?? 'createdAt:desc'} onChange={(event) => update('sort', event.target.value === 'createdAt:desc' ? '' : event.target.value)}>
            <option value="createdAt:desc">Newest created</option>
            <option value="createdAt:asc">Oldest created</option>
            <option value="targetDate:asc">Target date soonest</option>
            <option value="targetDate:desc">Target date latest</option>
            <option value="date:desc">Task date newest</option>
            <option value="date:asc">Task date oldest</option>
          </Select>
        </Field>
        <Field label="Task date from"><Input type="date" value={params.get('dateFrom') ?? ''} onChange={(event) => update('dateFrom', event.target.value)} /></Field>
        <Field label="Task date to"><Input type="date" value={params.get('dateTo') ?? ''} onChange={(event) => update('dateTo', event.target.value)} /></Field>
        <Field label="Target from"><Input type="date" value={params.get('targetFrom') ?? ''} onChange={(event) => update('targetFrom', event.target.value)} /></Field>
        <Field label="Target to"><Input type="date" value={params.get('targetTo') ?? ''} onChange={(event) => update('targetTo', event.target.value)} /></Field>
        {filtersActive ? (
          <div className="md:col-span-2 xl:col-span-4">
            <Button variant="ghost" onClick={() => { setSearchInput(''); setParams(new URLSearchParams()) }}>Clear filters</Button>
          </div>
        ) : null}
      </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {tasks.isLoading ? (
          <div className="space-y-3 p-4">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-10 w-full" />)}</div>
        ) : null}
        {tasks.isError ? <div className="p-4"><ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} /></div> : null}
        {tasks.data && tasks.data.items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={filtersActive ? 'No tasks match these filters' : 'No tasks yet'}
            description={filtersActive ? 'Try a wider date range or clear the filters.' : 'Create a task and assign it to an employee.'}
            action={filtersActive ? undefined : <Button asChild><Link to="/admin/tasks/create">Create task</Link></Button>}
          />
        ) : null}
        {tasks.data && tasks.data.items.length > 0 ? (
          <>
            <ul className="divide-y divide-border md:hidden">
              {tasks.data.items.map((task) => (
                <li key={task.id} className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">#{task.serialNumber} · {formatDate(task.date)}</p>
                      <button type="button" className="mt-1 text-left text-sm font-medium text-primary" onClick={() => navigate(`/admin/tasks/${task.id}`)}>
                        {task.issue}
                      </button>
                      <p className="mt-1 text-sm text-muted-foreground">{task.assignee?.name ?? 'Unassigned'}</p>
                    </div>
                    <StatusBadge status={task.status} overdue={task.isOverdue} />
                  </div>
                  <p className="line-clamp-2 text-sm text-slate-600">{task.action || 'No action yet'}</p>
                  <p className={`text-xs ${task.isOverdue ? 'font-medium text-red-600' : 'text-muted-foreground'}`}>Target {formatDate(task.targetDate)}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => navigate(`/admin/tasks/${task.id}`)}>View</Button>
                    <Button variant="outline" onClick={() => navigate(`/admin/tasks/${task.id}/edit`)}>Edit</Button>
                    <Button variant="outline" onClick={() => { setReassign(task); setAssigneeId(task.assignee?.id ?? '') }}>Reassign</Button>
                    <Button variant="outline" onClick={() => setRemove(task)}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
            <Table className="min-w-[1100px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Sr. No.</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Remark</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.data.items.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>{task.serialNumber}</TableCell>
                    <TableCell>{formatDate(task.date)}</TableCell>
                    <TableCell className="max-w-56 font-medium">{task.issue}</TableCell>
                    <TableCell>{task.assignee?.name ?? '—'}</TableCell>
                    <TableCell className="max-w-64"><span className="line-clamp-2">{task.action || '—'}</span></TableCell>
                    <TableCell className={task.isOverdue ? 'font-medium text-red-600' : ''}>{formatDate(task.targetDate)}</TableCell>
                    <TableCell><StatusBadge status={task.status} overdue={task.isOverdue} /></TableCell>
                    <TableCell className="max-w-48"><span className="line-clamp-2">{task.remark || task.latestComment || '—'}</span></TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger className="rounded-md p-2 hover:bg-secondary" aria-label={`Actions for task ${task.serialNumber}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onSelect={() => navigate(`/admin/tasks/${task.id}`)}>View</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => navigate(`/admin/tasks/${task.id}/edit`)}>Edit</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => { setReassign(task); setAssigneeId(task.assignee?.id ?? '') }}>Reassign</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setRemove(task)}>Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <Pagination
              page={tasks.data.page}
              totalPages={tasks.data.totalPages}
              total={tasks.data.total}
              pageSize={tasks.data.pageSize}
              onPageChange={(next) => update('page', String(next))}
            />
          </>
        ) : null}
      </div>

      <Dialog open={Boolean(reassign)} onOpenChange={(open) => !open && setReassign(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reassign task</DialogTitle>
            <DialogDescription>{reassign ? `Task #${reassign.serialNumber} · ${reassign.issue}` : ''}</DialogDescription>
          </DialogHeader>
          <Field label="Employee">
            <Select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
              <option value="">Select an employee</option>
              {employees.data?.items.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.name}</option>
              ))}
            </Select>
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReassign(null)}>Cancel</Button>
            <Button disabled={!assigneeId} loading={reassignMutation.isPending} onClick={() => reassignMutation.mutate()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(remove)} onOpenChange={(open) => !open && setRemove(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this task?</DialogTitle>
            <DialogDescription>It will disappear from lists, analytics, and reports. The history record is kept.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemove(null)}>Cancel</Button>
            <Button variant="destructive" loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>Delete task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
