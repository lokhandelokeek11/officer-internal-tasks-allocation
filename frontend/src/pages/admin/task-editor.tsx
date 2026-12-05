import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ErrorState, PageHeader } from '@/components/feedback'
import { TaskForm, type TaskFormValues } from '@/components/task-form'
import { TaskPanel } from '@/components/task-panel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api, getData, getErrorMessage } from '@/lib/api'
import { todayInputValue } from '@/lib/format'
import { usePageTitle } from '@/lib/use-page-title'
import type { EmployeeOption, Task, TaskDetail } from '@/types'

export function CreateTaskPage() {
  usePageTitle('Create task')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const employees = useQuery({
    queryKey: ['admin', 'employee-options'],
    queryFn: () => getData<{ items: EmployeeOption[] }>('/admin/employees', { purpose: 'options' }),
  })
  const mutation = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      const response = await api.post('/admin/tasks', values)
      return response.data.data as TaskDetail
    },
    onSuccess: async (task) => {
      toast.success(`Task #${task.serialNumber} created`)
      await queryClient.invalidateQueries()
      navigate('/admin/tasks')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const blank: Task = {
    id: '',
    serialNumber: 0,
    date: todayInputValue(),
    issue: '',
    action: '',
    targetDate: '',
    status: 'PENDING',
    remark: '',
    latestComment: null,
    completedAt: null,
    createdAt: '',
    updatedAt: '',
    isOverdue: false,
    assignee: null,
    createdBy: null,
  }

  return (
    <div>
      <PageHeader
        title="Create task"
        description="Describe the issue and assign it. The employee writes the action, and a remark only if they have one."
        actions={<Button variant="outline" asChild><Link to="/admin/tasks">Back to tasks</Link></Button>}
      />
      {employees.isError ? <ErrorState error={employees.error} onRetry={() => void employees.refetch()} /> : null}
      {employees.isSuccess && employees.data.items.length === 0 ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Add an active employee before creating a task.
        </div>
      ) : null}
      <TaskForm
        serialLabel="Assigned on save"
        employees={employees.data?.items ?? []}
        initial={blank}
        submitLabel="Create task"
        submitting={mutation.isPending}
        onSubmit={async (values) => { await mutation.mutateAsync(values) }}
      />
    </div>
  )
}

export function EditTaskPage() {
  const { id } = useParams()
  usePageTitle('Edit task')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const task = useQuery({
    queryKey: ['admin', 'task', id],
    queryFn: () => getData<TaskDetail>(`/admin/tasks/${id}`),
    enabled: Boolean(id),
  })
  const employees = useQuery({
    queryKey: ['admin', 'employee-options'],
    queryFn: () => getData<{ items: EmployeeOption[] }>('/admin/employees', { purpose: 'options' }),
  })
  const mutation = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      await api.put(`/admin/tasks/${id}`, values)
    },
    onSuccess: async () => {
      toast.success('Task updated')
      await queryClient.invalidateQueries()
      navigate(`/admin/tasks/${id}`)
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  return (
    <div>
      <PageHeader
        title="Edit task"
        description="Serial number and status stay on the workflow. The employee’s action and remark are not edited here."
        actions={<Button variant="outline" asChild><Link to={`/admin/tasks/${id}`}>Cancel</Link></Button>}
      />
      {task.isLoading ? <Skeleton className="h-80 w-full" /> : null}
      {task.isError ? <ErrorState error={task.error} onRetry={() => void task.refetch()} /> : null}
      {task.data ? (
        <TaskForm
          serialLabel={String(task.data.serialNumber)}
          employees={employees.data?.items ?? []}
          initial={task.data}
          submitLabel="Save changes"
          submitting={mutation.isPending}
          onSubmit={async (values) => { await mutation.mutateAsync(values) }}
        />
      ) : null}
    </div>
  )
}

export function AdminTaskDetailPage() {
  const { id } = useParams()
  usePageTitle('Task')
  const task = useQuery({
    queryKey: ['admin', 'task', id],
    queryFn: () => getData<TaskDetail>(`/admin/tasks/${id}`),
    enabled: Boolean(id),
  })
  const employees = useQuery({
    queryKey: ['admin', 'employee-options'],
    queryFn: () => getData<{ items: EmployeeOption[] }>('/admin/employees', { purpose: 'options' }),
  })

  return (
    <div>
      <PageHeader
        title={task.data ? `Task #${task.data.serialNumber}` : 'Task'}
        description="Review the instructions, remarks, and activity before approving."
        actions={<Button variant="outline" asChild><Link to="/admin/tasks">All tasks</Link></Button>}
      />
      {task.isLoading ? <Skeleton className="h-80 w-full" /> : null}
      {task.isError ? <ErrorState error={task.error} onRetry={() => void task.refetch()} /> : null}
      {task.data ? <TaskPanel task={task.data} role="ADMIN" employees={employees.data?.items ?? []} /> : null}
    </div>
  )
}
