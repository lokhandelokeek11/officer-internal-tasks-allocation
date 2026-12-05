import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { PageHeader, StatCard } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Input, PasswordInput } from '@/components/ui/input'
import { api, getData, getErrorMessage } from '@/lib/api'
import { formatDateTime, percent } from '@/lib/format'
import { useSession } from '@/lib/session'
import { usePageTitle } from '@/lib/use-page-title'
import type { TaskStats, User } from '@/types'
import { CheckCircle2, ClipboardList, Clock3, ListChecks, Timer } from 'lucide-react'

const nameSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
})

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(7, 'Use at least 7 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export function AccountPage({ mode }: { mode: 'admin' | 'employee' }) {
  usePageTitle(mode === 'admin' ? 'Settings' : 'My profile')
  const session = useSession()
  const queryClient = useQueryClient()
  const settings = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => getData<{ organizationName: string; timezone: string }>('/admin/settings'),
    enabled: mode === 'admin',
  })
  const profile = useQuery({
    queryKey: ['employee', 'profile'],
    queryFn: () => getData<{ user: User; stats: TaskStats }>('/employee/profile'),
    enabled: mode === 'employee',
  })

  const nameForm = useForm<z.infer<typeof nameSchema>>({
    resolver: zodResolver(nameSchema),
    values: { name: session.data?.user.name ?? '' },
  })
  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const nameMutation = useMutation({
    mutationFn: async (values: z.infer<typeof nameSchema>) => {
      await api.patch('/auth/profile', values)
    },
    onSuccess: async () => {
      toast.success('Name updated')
      await queryClient.invalidateQueries({ queryKey: ['session'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })
  const passwordMutation = useMutation({
    mutationFn: async (values: z.infer<typeof passwordSchema>) => {
      await api.post('/auth/change-password', values)
    },
    onSuccess: () => {
      toast.success('Password updated')
      passwordForm.reset()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const user = session.data?.user

  return (
    <div>
      <PageHeader
        title={mode === 'admin' ? 'Settings' : 'My profile'}
        description={mode === 'admin' ? 'Your administrator account and the office name shown on reports.' : 'Your account and completion record.'}
      />
      {mode === 'employee' && profile.data ? (
        <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5">
          <StatCard label="Assigned" value={profile.data.stats.total} icon={ClipboardList} tone="bg-slate-100 text-slate-700" />
          <StatCard label="Pending" value={profile.data.stats.pending} icon={Clock3} tone="bg-amber-50 text-amber-700" />
          <StatCard label="In progress" value={profile.data.stats.inProgress} icon={Timer} tone="bg-blue-50 text-blue-700" />
          <StatCard label="In review" value={profile.data.stats.inReview} icon={ListChecks} tone="bg-violet-50 text-violet-700" />
          <StatCard label="Completed" value={`${profile.data.stats.completed} · ${percent(profile.data.stats.completionPercentage)}`} icon={CheckCircle2} tone="bg-green-50 text-green-700" />
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={nameForm.handleSubmit((values) => nameMutation.mutate(values))}>
              <Field label="Full name" error={nameForm.formState.errors.name?.message}>
                <Input {...nameForm.register('name')} />
              </Field>
              <Field label="Email" hint="Ask an administrator to change an employee email.">
                <Input value={user?.email ?? ''} disabled readOnly />
              </Field>
              <Field label="Role">
                <Input value={user?.role === 'ADMIN' ? 'Administrator' : 'Employee'} disabled readOnly />
              </Field>
              {settings.data ? (
                <>
                  <Field label="Organization"><Input value={settings.data.organizationName} disabled readOnly /></Field>
                  <Field label="Timezone" hint="Used for overdue dates and report ranges."><Input value={settings.data.timezone} disabled readOnly /></Field>
                </>
              ) : null}
              <p className="text-xs text-muted-foreground">Signed in since {user ? formatDateTime(user.createdAt) : '—'}</p>
              <Button type="submit" loading={nameMutation.isPending}>Save name</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={passwordForm.handleSubmit((values) => passwordMutation.mutate(values))}>
              <Field label="Current password" error={passwordForm.formState.errors.currentPassword?.message}>
                <PasswordInput autoComplete="current-password" {...passwordForm.register('currentPassword')} />
              </Field>
              <Field label="New password" error={passwordForm.formState.errors.newPassword?.message}>
                <PasswordInput autoComplete="new-password" {...passwordForm.register('newPassword')} />
              </Field>
              <Field label="Confirm new password" error={passwordForm.formState.errors.confirmPassword?.message}>
                <PasswordInput autoComplete="new-password" {...passwordForm.register('confirmPassword')} />
              </Field>
              <Button type="submit" loading={passwordMutation.isPending}>Update password</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
