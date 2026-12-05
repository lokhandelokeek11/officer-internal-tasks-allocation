import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock3,
  ListChecks,
  Timer,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, ErrorState, PageHeader, StatCard, StatSkeleton } from '@/components/feedback'
import { StatusBadge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getData } from '@/lib/api'
import { formatDate, percent, statusLabel } from '@/lib/format'
import { usePageTitle } from '@/lib/use-page-title'
import type { AdminDashboard, TaskStatus } from '@/types'

const colors: Record<TaskStatus, string> = {
  PENDING: '#d97706',
  IN_PROGRESS: '#2563eb',
  IN_REVIEW: '#7c3aed',
  COMPLETED: '#16a34a',
}

export function AdminDashboardPage() {
  usePageTitle('Dashboard')
  const [trend, setTrend] = useState<'7d' | '30d' | '90d'>('30d')
  const query = useQuery({
    queryKey: ['admin', 'dashboard', trend],
    queryFn: () => getData<AdminDashboard>('/admin/dashboard', { trend }),
  })

  const data = query.data

  return (
    <div>
      <PageHeader title="Dashboard" description="A live view of every task currently in the office." />
      {query.isLoading ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, index) => <StatSkeleton key={index} />)}
        </div>
      ) : null}
      {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-6">
            <StatCard label="Total tasks" value={data.kpis.total} icon={ClipboardList} tone="bg-slate-100 text-slate-700" />
            <StatCard label="Completed" value={data.kpis.completed} icon={CheckCircle2} tone="bg-green-50 text-green-700" />
            <StatCard label="Pending" value={data.kpis.pending} icon={Clock3} tone="bg-amber-50 text-amber-700" />
            <StatCard label="In progress" value={data.kpis.inProgress} icon={Timer} tone="bg-blue-50 text-blue-700" />
            <StatCard label="In review" value={data.kpis.inReview} icon={ListChecks} tone="bg-violet-50 text-violet-700" />
            <Link to="/admin/tasks?status=OVERDUE" className="block">
              <StatCard label="Overdue" value={data.kpis.overdue} icon={AlertTriangle} tone="bg-red-50 text-red-700" />
            </Link>
          </div>

          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Task status</CardTitle>
              </CardHeader>
              <CardContent className="h-64 sm:h-72">
                {data.kpis.total === 0 ? (
                  <EmptyState icon={ClipboardList} title="No tasks yet" description="Create the first task and the status chart will fill in from the database." />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.statusOverview} dataKey="count" nameKey="status" innerRadius={58} outerRadius={86} paddingAngle={2}>
                        {data.statusOverview.map((entry) => (
                          <Cell key={entry.status} fill={colors[entry.status]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value, _name, item) => [value, statusLabel(item.payload.status as TaskStatus)]} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Completed tasks</CardTitle>
                <div className="flex w-full rounded-lg border border-border p-1 sm:w-auto">
                  {(['7d', '30d', '90d'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTrend(option)}
                      className={`min-h-11 flex-1 rounded-md px-2.5 text-xs font-medium sm:min-h-0 sm:flex-none sm:py-1 ${trend === option ? 'bg-primary text-white' : 'text-muted-foreground'}`}
                    >
                      {option === '7d' ? '7 days' : option === '30d' ? '30 days' : '90 days'}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.completionTrend}>
                    <XAxis dataKey="date" tickFormatter={(value) => formatDate(String(value)).slice(0, 6)} minTickGap={24} fontSize={12} />
                    <YAxis allowDecimals={false} width={32} fontSize={12} />
                    <Tooltip labelFormatter={(value) => formatDate(String(value))} />
                    <Line type="monotone" dataKey="count" name="Completed" stroke="#2563eb" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Employee performance</CardTitle>
            </CardHeader>
            {data.employeePerformance.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No employees yet" description="Add an employee account before tasks can be assigned." />
            ) : (
              <>
              <ul className="divide-y divide-border md:hidden">
                {data.employeePerformance.map((employee) => (
                  <li key={employee.id} className="px-4 py-3">
                    <p className="font-medium">{employee.name}</p>
                    <p className="break-all text-xs text-muted-foreground">{employee.isActive ? employee.email : 'Inactive'}</p>
                    <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <div><dt className="text-muted-foreground">Assigned</dt><dd className="font-semibold">{employee.total}</dd></div>
                      <div><dt className="text-muted-foreground">Completed</dt><dd className="font-semibold">{employee.completed}</dd></div>
                      <div><dt className="text-muted-foreground">Pending</dt><dd className="font-semibold">{employee.pending}</dd></div>
                      <div><dt className="text-muted-foreground">In review</dt><dd className="font-semibold">{employee.inReview}</dd></div>
                      <div><dt className="text-muted-foreground">Overdue</dt><dd className={employee.overdue > 0 ? 'font-semibold text-red-600' : 'font-semibold'}>{employee.overdue}</dd></div>
                      <div><dt className="text-muted-foreground">Rate</dt><dd className="font-semibold">{percent(employee.completionPercentage)}</dd></div>
                    </dl>
                  </li>
                ))}
              </ul>
              <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Assigned</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead>In review</TableHead>
                    <TableHead>Overdue</TableHead>
                    <TableHead>Completion</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.employeePerformance.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>
                        <p className="font-medium">{employee.name}</p>
                        <p className="text-xs text-muted-foreground">{employee.isActive ? employee.email : 'Inactive'}</p>
                      </TableCell>
                      <TableCell>{employee.total}</TableCell>
                      <TableCell>{employee.completed}</TableCell>
                      <TableCell>{employee.pending}</TableCell>
                      <TableCell>{employee.inReview}</TableCell>
                      <TableCell className={employee.overdue > 0 ? 'font-medium text-red-600' : ''}>{employee.overdue}</TableCell>
                      <TableCell>{percent(employee.completionPercentage)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
              </>
            )}
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <TaskTable title="Recent tasks" tasks={data.recentTasks} empty="Tasks you create or update will show up here." />
            <TaskTable title="Overdue tasks" tasks={data.overdueTasks} empty="Nothing is past its target date." />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function TaskTable({ title, tasks, empty }: { title: string; tasks: AdminDashboard['recentTasks']; empty: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      {tasks.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nothing here" description={empty} />
      ) : (
        <>
        <ul className="divide-y divide-border md:hidden">
          {tasks.map((task) => (
            <li key={task.id} className="space-y-2 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/admin/tasks/${task.id}`} className="min-w-0 break-words text-sm font-medium text-primary hover:underline">
                  #{task.serialNumber} {task.issue}
                </Link>
                <StatusBadge status={task.status} overdue={task.isOverdue} />
              </div>
              <p className="text-xs text-muted-foreground">{task.assignee?.name ?? 'Unassigned'} · Target {formatDate(task.targetDate)}</p>
            </li>
          ))}
        </ul>
        <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sr. No.</TableHead>
              <TableHead>Issue</TableHead>
              <TableHead>Assignee</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell>{task.serialNumber}</TableCell>
                <TableCell>
                  <Link to={`/admin/tasks/${task.id}`} className="font-medium text-primary hover:underline">
                    {task.issue}
                  </Link>
                </TableCell>
                <TableCell>{task.assignee?.name ?? '—'}</TableCell>
                <TableCell>{formatDate(task.targetDate)}</TableCell>
                <TableCell><StatusBadge status={task.status} overdue={task.isOverdue} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
        </>
      )}
    </Card>
  )
}
