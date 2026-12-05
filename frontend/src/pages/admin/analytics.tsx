import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useState } from 'react'
import { EmptyState, ErrorState, PageHeader, StatCard, StatSkeleton } from '@/components/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getData } from '@/lib/api'
import { formatDate, percent, statusLabel } from '@/lib/format'
import { usePageTitle } from '@/lib/use-page-title'
import type { Analytics, TaskStatus } from '@/types'
import { ClipboardList } from 'lucide-react'

const colors: Record<TaskStatus, string> = {
  PENDING: '#d97706',
  IN_PROGRESS: '#2563eb',
  IN_REVIEW: '#7c3aed',
  COMPLETED: '#16a34a',
}

export function AnalyticsPage() {
  usePageTitle('Analytics')
  const [period, setPeriod] = useState('30d')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const customReady = period !== 'custom' || (Boolean(from) && Boolean(to) && from <= to)
  const query = useQuery({
    queryKey: ['admin', 'analytics', period, from, to],
    queryFn: () => getData<Analytics>('/admin/analytics', { period, from: from || undefined, to: to || undefined }),
    enabled: customReady,
  })

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Completion rate is completed tasks divided by tasks whose task date falls in the selected period. Deleted tasks are excluded."
      />
      <div className="mb-4 grid gap-3 rounded-xl border border-border bg-card p-4 shadow-sm md:grid-cols-3">
        <Field label="Period">
          <Select value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="today">Today</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="custom">Custom range</option>
          </Select>
        </Field>
        {period === 'custom' ? (
          <>
            <Field label="Start date"><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
            <Field label="End date"><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
          </>
        ) : null}
      </div>
      {period === 'custom' && !customReady ? <p className="text-sm text-muted-foreground">Choose a start date and an end date.</p> : null}
      {query.isLoading ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <StatSkeleton key={index} />)}</div>
      ) : null}
      {query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : null}
      {query.data ? <AnalyticsBody data={query.data} /> : null}
    </div>
  )
}

function AnalyticsBody({ data }: { data: Analytics }) {
  const chartData = data.statusDistribution.map((item) => ({
    ...item,
    name: statusLabel(item.status),
  }))
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        {formatDate(data.range.from)} – {formatDate(data.range.to)}
      </p>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <StatCard label="Tasks created" value={data.kpis.total} icon={ClipboardList} tone="bg-slate-100 text-slate-700" />
        <StatCard label="Completed" value={data.kpis.completed} icon={ClipboardList} tone="bg-green-50 text-green-700" />
        <StatCard label="Completion rate" value={percent(data.kpis.completionRate)} icon={ClipboardList} tone="bg-blue-50 text-blue-700" />
        <StatCard label="Pending" value={data.kpis.pending} icon={ClipboardList} tone="bg-amber-50 text-amber-700" />
        <StatCard label="In review" value={data.kpis.inReview} icon={ClipboardList} tone="bg-violet-50 text-violet-700" />
        <StatCard label="Overdue" value={data.kpis.overdue} icon={ClipboardList} tone="bg-red-50 text-red-700" />
      </div>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><CardTitle>Status distribution</CardTitle></CardHeader>
          <CardContent className="h-64 sm:h-72">
            {data.kpis.total === 0 ? <EmptyState icon={ClipboardList} title="No tasks in this period" description="Change the dates to see recorded work." /> : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} dataKey="count" nameKey="name" innerRadius={58} outerRadius={86}>
                    {chartData.map((entry) => <Cell key={entry.status} fill={colors[entry.status]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader><CardTitle>Daily completions</CardTitle></CardHeader>
          <CardContent className="h-64 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.dailyCompletion}>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(value) => formatDate(String(value)).slice(0, 6)} minTickGap={28} fontSize={12} />
                <YAxis allowDecimals={false} width={32} fontSize={12} />
                <Tooltip labelFormatter={(value) => formatDate(String(value))} />
                <Line type="monotone" dataKey="count" name="Completed" stroke="#2563eb" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader><CardTitle>Monthly completions</CardTitle></CardHeader>
          <CardContent className="h-64 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyCompletion}>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis allowDecimals={false} width={32} fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" name="Completed" fill="#2563eb" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader><CardTitle>Assigned vs completed</CardTitle></CardHeader>
          <CardContent style={{ height: Math.max(220, data.assignedVsCompleted.length * 56) }}>
            {data.assignedVsCompleted.length === 0 ? <EmptyState icon={ClipboardList} title="No employees" description="Employee comparison appears after you add accounts." /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={data.assignedVsCompleted} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} fontSize={12} />
                  <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="assigned" name="Assigned" fill="#94a3b8" radius={4} />
                  <Bar dataKey="completed" name="Completed" fill="#16a34a" radius={4} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Employee performance</CardTitle></CardHeader>
        {data.employeePerformance.length === 0 ? <EmptyState icon={ClipboardList} title="No employees" description="Add employees to compare their work." /> : (
          <>
          <ul className="divide-y divide-border md:hidden">
            {data.employeePerformance.map((employee) => (
              <li key={employee.id} className="px-4 py-3">
                <p className="font-medium">{employee.name}</p>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div><dt className="text-muted-foreground">Assigned</dt><dd className="font-semibold">{employee.total}</dd></div>
                  <div><dt className="text-muted-foreground">Completed</dt><dd className="font-semibold">{employee.completed}</dd></div>
                  <div><dt className="text-muted-foreground">Pending</dt><dd className="font-semibold">{employee.pending}</dd></div>
                  <div><dt className="text-muted-foreground">In review</dt><dd className="font-semibold">{employee.inReview}</dd></div>
                  <div><dt className="text-muted-foreground">Overdue</dt><dd className="font-semibold">{employee.overdue}</dd></div>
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
                  <TableCell className="font-medium">{employee.name}</TableCell>
                  <TableCell>{employee.total}</TableCell>
                  <TableCell>{employee.completed}</TableCell>
                  <TableCell>{employee.pending}</TableCell>
                  <TableCell>{employee.inReview}</TableCell>
                  <TableCell>{employee.overdue}</TableCell>
                  <TableCell>{percent(employee.completionPercentage)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
          </>
        )}
      </Card>
    </div>
  )
}
