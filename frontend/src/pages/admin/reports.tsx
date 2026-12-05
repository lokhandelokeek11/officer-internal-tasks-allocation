import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { ErrorState, PageHeader } from '@/components/feedback'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getData, getErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { downloadTaskReport } from '@/lib/pdf'
import { usePageTitle } from '@/lib/use-page-title'
import type { EmployeeRow, PageResult, Report } from '@/types'

const exports = [
  { id: 'all', label: 'All tasks', title: 'All Tasks', params: {} },
  { id: 'completed', label: 'Completed', title: 'Completed Tasks', params: { status: 'COMPLETED' } },
  { id: 'pending', label: 'Pending', title: 'Pending Tasks', params: { status: 'PENDING' } },
  { id: 'progress', label: 'In progress', title: 'In Progress Tasks', params: { status: 'IN_PROGRESS' } },
  { id: 'review', label: 'In review', title: 'In Review Tasks', params: { status: 'IN_REVIEW' } },
  { id: 'overdue', label: 'Overdue', title: 'Overdue Tasks', params: { view: 'overdue' } },
  { id: 'employee', label: 'Employee-wise', title: 'Employee Report', params: { employee: true } },
] as const

export function ReportsPage() {
  usePageTitle('Reports')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [status, setStatus] = useState('')
  const [exporting, setExporting] = useState('')
  const employees = useQuery({
    queryKey: ['admin', 'employees', 'directory'],
    queryFn: () => getData<PageResult<EmployeeRow>>('/admin/employees', { page: 1, pageSize: 100 }),
  })
  const report = useQuery({
    queryKey: ['admin', 'reports', from, to, employeeId, status],
    queryFn: () => getData<Report>('/admin/reports', {
      from: from || undefined,
      to: to || undefined,
      employeeId: employeeId || undefined,
      status: status && status !== 'OVERDUE' ? status : undefined,
      view: status === 'OVERDUE' ? 'overdue' : undefined,
    }),
  })

  async function exportReport(item: (typeof exports)[number]) {
    if (item.id === 'employee' && !employeeId) {
      toast.error('Select an employee for an employee-wise report.')
      return
    }
    setExporting(item.id)
    try {
      const params: Record<string, unknown> = {
        from: from || undefined,
        to: to || undefined,
      }
      if ('status' in item.params && item.params.status) params.status = item.params.status
      if ('view' in item.params && item.params.view) params.view = item.params.view
      if (item.id === 'employee') params.employeeId = employeeId
      const data = await getData<Report>('/admin/reports', params)
      const employeeName = employees.data?.items.find((employee) => employee.id === employeeId)?.name
      downloadTaskReport(data, item.id === 'employee' && employeeName ? `${employeeName} tasks` : item.title)
      toast.success('Report downloaded')
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setExporting('')
    }
  }

  return (
    <div>
      <PageHeader title="Reports" description="Preview a filtered list, then download a PDF for a status or for one employee." />
      <div className="mb-4 grid gap-3 rounded-xl border border-border bg-card p-4 shadow-sm md:grid-cols-4">
        <Field label="Start date"><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="End date"><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
        <Field label="Employee">
          <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
            <option value="">All employees</option>
            {employees.data?.items.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}{employee.isActive ? '' : ' (inactive)'}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Preview status">
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="IN_REVIEW">In review</option>
            <option value="COMPLETED">Completed</option>
            <option value="OVERDUE">Overdue</option>
          </Select>
        </Field>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {exports.map((item) => (
          <Button key={item.id} variant="outline" loading={exporting === item.id} onClick={() => void exportReport(item)}>
            Export {item.label}
          </Button>
        ))}
      </div>
      {report.isError ? <ErrorState error={report.error} onRetry={() => void report.refetch()} /> : null}
      {report.data ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap gap-4 border-b border-border px-4 py-3 text-sm text-muted-foreground">
            <span>{report.data.summary.total} records</span>
            <span>Completed {report.data.summary.completed}</span>
            <span>Pending {report.data.summary.pending}</span>
            <span>In progress {report.data.summary.inProgress}</span>
            <span>In review {report.data.summary.inReview}</span>
            <span>Overdue {report.data.summary.overdue}</span>
            {report.data.truncated ? <span className="text-amber-700">Preview and export are limited to 2,000 rows.</span> : null}
          </div>
          <ul className="divide-y divide-border md:hidden">
            {report.data.tasks.slice(0, 50).map((task) => (
              <li key={task.id} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">#{task.serialNumber} · {formatDate(task.date)}</p>
                    <p className="mt-1 text-sm font-medium">{task.issue}</p>
                    <p className="text-sm text-muted-foreground">{task.assignee?.name ?? '—'}</p>
                  </div>
                  <StatusBadge status={task.status} overdue={task.isOverdue} />
                </div>
                <p className="text-xs text-muted-foreground">Target {formatDate(task.targetDate)}</p>
                <p className="line-clamp-3 text-sm text-slate-600">{task.reportRemark || 'No remark'}</p>
              </li>
            ))}
            {report.data.tasks.length === 0 ? <li className="px-4 py-8 text-center text-sm text-muted-foreground">No tasks match this report.</li> : null}
          </ul>
          <div className="hidden md:block">
          <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow>
                <TableHead>Sr. No.</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Issue</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Remark</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.data.tasks.slice(0, 50).map((task) => (
                <TableRow key={task.id}>
                  <TableCell>{task.serialNumber}</TableCell>
                  <TableCell>{formatDate(task.date)}</TableCell>
                  <TableCell className="max-w-56">{task.issue}</TableCell>
                  <TableCell>{task.assignee?.name ?? '—'}</TableCell>
                  <TableCell>{formatDate(task.targetDate)}</TableCell>
                  <TableCell><StatusBadge status={task.status} overdue={task.isOverdue} /></TableCell>
                  <TableCell className="max-w-56"><span className="line-clamp-2">{task.reportRemark || '—'}</span></TableCell>
                </TableRow>
              ))}
              {report.data.tasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No tasks match this report.</TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
          </div>
          {report.data.tasks.length > 50 ? (
            <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">Showing the first 50 rows. The PDF includes every returned record.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
