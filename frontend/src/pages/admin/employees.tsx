import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { EmptyState, ErrorState, PageHeader, Pagination } from '@/components/feedback'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, Input, PasswordInput } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, getData, getErrorMessage } from '@/lib/api'
import { formatDate, percent } from '@/lib/format'
import { usePageTitle } from '@/lib/use-page-title'
import type { EmployeeDetail, EmployeeRow, PageResult } from '@/types'

const passwordSchema = z
  .string()
  .min(7, 'Use at least 7 characters')
  .max(72)
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/[0-9]/, 'Include a number')

const createSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter the full name'),
    email: z.email('Enter a valid email'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

const editSchema = z.object({
  name: z.string().trim().min(2, 'Enter the full name'),
  email: z.email('Enter a valid email'),
})

const resetSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export function EmployeesPage() {
  usePageTitle('Employees')
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editEmployee, setEditEmployee] = useState<EmployeeRow | null>(null)
  const [resetEmployee, setResetEmployee] = useState<EmployeeRow | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [statusTarget, setStatusTarget] = useState<EmployeeRow | null>(null)

  const employees = useQuery({
    queryKey: ['admin', 'employees', page, search],
    queryFn: () => getData<PageResult<EmployeeRow>>('/admin/employees', { page, pageSize: 10, search: search || undefined }),
  })
  const detail = useQuery({
    queryKey: ['admin', 'employee', detailId],
    queryFn: () => getData<EmployeeDetail>(`/admin/employees/${detailId}`),
    enabled: Boolean(detailId),
  })

  async function refresh() {
    await queryClient.invalidateQueries()
  }

  const createForm = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })
  const editForm = useForm<z.infer<typeof editSchema>>({
    resolver: zodResolver(editSchema),
    values: { name: editEmployee?.name ?? '', email: editEmployee?.email ?? '' },
  })
  const resetForm = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const createMutation = useMutation({
    mutationFn: async (values: z.infer<typeof createSchema>) => {
      await api.post('/admin/employees', { ...values, email: values.email.trim() })
    },
    onSuccess: async () => {
      toast.success('Employee account created')
      setCreateOpen(false)
      createForm.reset()
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })
  const editMutation = useMutation({
    mutationFn: async (values: z.infer<typeof editSchema>) => {
      if (!editEmployee) return
      await api.put(`/admin/employees/${editEmployee.id}`, values)
    },
    onSuccess: async () => {
      toast.success('Employee updated')
      setEditEmployee(null)
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })
  const resetMutation = useMutation({
    mutationFn: async (values: z.infer<typeof resetSchema>) => {
      if (!resetEmployee) return
      await api.post(`/admin/employees/${resetEmployee.id}/reset-password`, values)
    },
    onSuccess: async () => {
      toast.success('Temporary password saved')
      setResetEmployee(null)
      resetForm.reset()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })
  const statusMutation = useMutation({
    mutationFn: async () => {
      if (!statusTarget) return
      await api.patch(`/admin/employees/${statusTarget.id}/status`, { isActive: !statusTarget.isActive })
    },
    onSuccess: async () => {
      toast.success(statusTarget?.isActive ? 'Employee deactivated' : 'Employee activated')
      setStatusTarget(null)
      await refresh()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  return (
    <div>
      <PageHeader
        title="Employees"
        description="Only you can create accounts. Deactivating someone blocks login and keeps their task history."
        actions={<Button onClick={() => { createForm.reset(); setCreateOpen(true) }}>Add employee</Button>}
      />
      <div className="mb-4 max-w-sm">
        <Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search name or email" />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {employees.isLoading ? <div className="space-y-3 p-4">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-10" />)}</div> : null}
        {employees.isError ? <div className="p-4"><ErrorState error={employees.error} onRetry={() => void employees.refetch()} /></div> : null}
        {employees.data && employees.data.items.length === 0 ? (
          <EmptyState icon={Users} title="No employees yet" description="Add the people who will receive tasks." />
        ) : null}
        {employees.data && employees.data.items.length > 0 ? (
          <>
            <ul className="divide-y divide-border md:hidden">
              {employees.data.items.map((employee) => (
                <li key={employee.id} className="space-y-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{employee.name}</p>
                    <p className="break-all text-sm text-muted-foreground">{employee.email}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{employee.isActive ? 'Active' : 'Inactive'}</p>
                  </div>
                  <dl className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div><dt className="text-muted-foreground">Total</dt><dd className="font-semibold">{employee.stats.total}</dd></div>
                    <div><dt className="text-muted-foreground">Done</dt><dd className="font-semibold">{employee.stats.completed}</dd></div>
                    <div><dt className="text-muted-foreground">Pending</dt><dd className="font-semibold">{employee.stats.pending}</dd></div>
                    <div><dt className="text-muted-foreground">Review</dt><dd className="font-semibold">{employee.stats.inReview}</dd></div>
                  </dl>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => setDetailId(employee.id)}>View</Button>
                    <Button variant="outline" onClick={() => setEditEmployee(employee)}>Edit</Button>
                    <Button variant="outline" onClick={() => { resetForm.reset(); setResetEmployee(employee) }}>Reset password</Button>
                    <Button variant={employee.isActive ? 'destructive' : 'secondary'} onClick={() => setStatusTarget(employee)}>
                      {employee.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
            <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Pending</TableHead>
                  <TableHead>In review</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.data.items.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">{employee.name}</TableCell>
                    <TableCell>{employee.email}</TableCell>
                    <TableCell>{employee.isActive ? 'Active' : 'Inactive'}</TableCell>
                    <TableCell>{employee.stats.total}</TableCell>
                    <TableCell>{employee.stats.completed}</TableCell>
                    <TableCell>{employee.stats.pending}</TableCell>
                    <TableCell>{employee.stats.inReview}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setDetailId(employee.id)}>View</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditEmployee(employee)}>Edit</Button>
                        <Button size="sm" variant="outline" onClick={() => { resetForm.reset(); setResetEmployee(employee) }}>Reset password</Button>
                        <Button size="sm" variant={employee.isActive ? 'destructive' : 'secondary'} onClick={() => setStatusTarget(employee)}>
                          {employee.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <Pagination page={employees.data.page} totalPages={employees.data.totalPages} total={employees.data.total} pageSize={employees.data.pageSize} onPageChange={setPage} />
          </>
        ) : null}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add employee</DialogTitle>
            <DialogDescription>Share the temporary password directly. Employees cannot register themselves.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={createForm.handleSubmit((values) => createMutation.mutate(values))}>
            <Field label="Full name" error={createForm.formState.errors.name?.message}><Input {...createForm.register('name')} /></Field>
            <Field label="Email" error={createForm.formState.errors.email?.message}><Input type="email" {...createForm.register('email')} /></Field>
            <Field label="Temporary password" error={createForm.formState.errors.password?.message}><PasswordInput {...createForm.register('password')} /></Field>
            <Field label="Confirm password" error={createForm.formState.errors.confirmPassword?.message}><PasswordInput {...createForm.register('confirmPassword')} /></Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" loading={createMutation.isPending}>Create account</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editEmployee)} onOpenChange={(open) => !open && setEditEmployee(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit employee</DialogTitle>
            <DialogDescription>Name and email are the only account details you can change here.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={editForm.handleSubmit((values) => editMutation.mutate(values))}>
            <Field label="Full name" error={editForm.formState.errors.name?.message}><Input {...editForm.register('name')} /></Field>
            <Field label="Email" error={editForm.formState.errors.email?.message}><Input type="email" {...editForm.register('email')} /></Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditEmployee(null)}>Cancel</Button>
              <Button type="submit" loading={editMutation.isPending}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(resetEmployee)} onOpenChange={(open) => !open && setResetEmployee(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>Set a temporary password for {resetEmployee?.name}. Tell them in person or through your usual office channel.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={resetForm.handleSubmit((values) => resetMutation.mutate(values))}>
            <Field label="New password" error={resetForm.formState.errors.password?.message}><PasswordInput {...resetForm.register('password')} /></Field>
            <Field label="Confirm password" error={resetForm.formState.errors.confirmPassword?.message}><PasswordInput {...resetForm.register('confirmPassword')} /></Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetEmployee(null)}>Cancel</Button>
              <Button type="submit" loading={resetMutation.isPending}>Save password</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(statusTarget)} onOpenChange={(open) => !open && setStatusTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{statusTarget?.isActive ? 'Deactivate employee' : 'Activate employee'}</DialogTitle>
            <DialogDescription>
              {statusTarget?.isActive
                ? `${statusTarget.name} will not be able to sign in. Existing tasks stay assigned to them.`
                : `${statusTarget?.name} will be able to sign in again.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusTarget(null)}>Cancel</Button>
            <Button variant={statusTarget?.isActive ? 'destructive' : 'default'} loading={statusMutation.isPending} onClick={() => statusMutation.mutate()}>
              {statusTarget?.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(detailId)} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail.data?.name ?? 'Employee'}</DialogTitle>
            <DialogDescription>{detail.data?.email}</DialogDescription>
          </DialogHeader>
          {detail.isLoading ? <Skeleton className="h-32" /> : null}
          {detail.isError ? <ErrorState error={detail.error} onRetry={() => void detail.refetch()} /> : null}
          {detail.data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <Metric label="Assigned" value={detail.data.stats.total} />
                <Metric label="Completed" value={detail.data.stats.completed} />
                <Metric label="Overdue" value={detail.data.stats.overdue} />
                <Metric label="Completion" value={percent(detail.data.stats.completionPercentage)} />
              </div>
              <p className="text-xs text-muted-foreground">Joined {formatDate(detail.data.createdAt.slice(0, 10))} · {detail.data.isActive ? 'Active' : 'Inactive'}</p>
              <ul className="space-y-2">
                {detail.data.recentTasks.length === 0 ? <li className="text-sm text-muted-foreground">No tasks assigned.</li> : null}
                {detail.data.recentTasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                    <span>#{task.serialNumber} {task.issue}</span>
                    <StatusBadge status={task.status} overdue={task.isOverdue} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg bg-secondary px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  )
}
