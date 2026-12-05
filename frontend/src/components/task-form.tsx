import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { statusLabel } from '@/lib/format'
import type { EmployeeOption, Task } from '@/types'

const schema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'),
    issue: z.string().trim().min(1, 'Issue is required').max(2000, 'Keep the issue under 2,000 characters'),
    assigneeId: z.string().min(1, 'Select an employee'),
    targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a target date'),
  })
  .refine((value) => value.targetDate >= value.date, {
    message: 'Target date cannot be earlier than the task date',
    path: ['targetDate'],
  })

export type TaskFormValues = z.infer<typeof schema>

export function TaskForm({
  serialLabel,
  employees,
  initial,
  submitLabel,
  submitting,
  onSubmit,
}: {
  serialLabel: string
  employees: EmployeeOption[]
  initial?: Task
  submitLabel: string
  submitting: boolean
  onSubmit: (values: TaskFormValues) => Promise<void>
}) {
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: initial?.date.slice(0, 10) ?? '',
      issue: initial?.issue ?? '',
      assigneeId: initial?.assignee?.id ?? '',
      targetDate: initial?.targetDate.slice(0, 10) ?? '',
    },
  })

  const options = [...employees]
  if (initial?.assignee && !options.some((employee) => employee.id === initial.assignee?.id)) {
    options.unshift({
      id: initial.assignee.id,
      name: initial.assignee.name,
      email: initial.assignee.email ?? '',
    })
  }

  return (
    <Card>
      <CardContent>
        <form className="grid gap-5 md:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <Field label="Sr. No." hint={initial ? undefined : 'Assigned automatically when the task is saved.'}>
            <Input value={serialLabel} disabled readOnly />
          </Field>
          <Field label="Date" htmlFor="date" error={form.formState.errors.date?.message}>
            <Input id="date" type="date" {...form.register('date')} />
          </Field>
          <Field label="Assignee" htmlFor="assigneeId" error={form.formState.errors.assigneeId?.message}>
            <Select id="assigneeId" {...form.register('assigneeId')}>
              <option value="">Select an employee</option>
              {options.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name} · {employee.email}
                </option>
              ))}
            </Select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Issue" htmlFor="issue" error={form.formState.errors.issue?.message}>
              <Textarea id="issue" className="min-h-44 sm:min-h-56" {...form.register('issue')} />
            </Field>
          </div>
          <Field label="Target date" htmlFor="targetDate" error={form.formState.errors.targetDate?.message}>
            <Input id="targetDate" type="date" {...form.register('targetDate')} />
          </Field>
          <Field label="Status">
            <Input value={initial ? statusLabel(initial.status) : 'Pending'} disabled readOnly />
          </Field>
          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" loading={submitting || form.formState.isSubmitting}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
