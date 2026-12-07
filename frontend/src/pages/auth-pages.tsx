import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, Input, PasswordInput } from '@/components/ui/input'
import { api, getErrorMessage, setAuthToken } from '@/lib/api'
import { useSession } from '@/lib/session'
import { usePageTitle } from '@/lib/use-page-title'
import type { Session } from '@/types'

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean(),
})

type LoginValues = z.infer<typeof loginSchema>

export function LoginPage() {
  usePageTitle('Sign in')
  const session = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState('')
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  })

  if (session.isLoading) return <ScreenLoader />
  if (session.data) {
    return <Navigate to={session.data.user.role === 'ADMIN' ? '/admin/dashboard' : '/employee/dashboard'} replace />
  }

  async function onSubmit(values: LoginValues) {
    setFormError('')
    try {
      const response = await api.post('/auth/login', {
        email: values.email.trim(),
        password: values.password,
        rememberMe: values.rememberMe,
      })
      const next = response.data.data as Session
      if (next.token) {
        setAuthToken(next.token, values.rememberMe)
      }
      queryClient.setQueryData(['session'], next)
      navigate(next.user.role === 'ADMIN' ? '/admin/dashboard' : '/employee/dashboard', { replace: true })
    } catch (error) {
      setFormError(getErrorMessage(error))
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section className="relative hidden flex-col justify-between bg-[#1d4ed8] p-12 text-white lg:flex">
        <Logo inverted />
        <div>
          <h1 className="max-w-md text-4xl font-semibold tracking-tight">Internal work, clearly assigned.</h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/80">
            Kishor assigns the work. Employees see only their own tasks, move them through review, and wait for approval before anything is marked complete.
          </p>
        </div>
        <p className="text-sm text-white/70">OfficeTrack · Assign. Track. Complete.</p>
      </section>
      <section className="flex items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] sm:px-6 sm:py-16">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use the account created by your administrator.</p>
          <form className="mt-8 space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
            {formError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>
            ) : null}
            <Field label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" placeholder="name@company.com" {...form.register('email')} />
            </Field>
            <Field label="Password" htmlFor="password" error={form.formState.errors.password?.message}>
              <PasswordInput id="password" autoComplete="current-password" {...form.register('password')} />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <Checkbox
                  checked={form.watch('rememberMe')}
                  onCheckedChange={(checked) => form.setValue('rememberMe', checked === true)}
                />
                Remember me
              </label>
              <Link to="/forgot-password" className="text-sm font-medium text-primary hover:text-primary-dark">
                Forgot password
              </Link>
            </div>
            <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Signing in' : 'Sign in'}
            </Button>
          </form>
        </div>
      </section>
    </div>
  )
}

const forgotSchema = z.object({
  email: z.email('Enter a valid email address'),
})

export function ForgotPasswordPage() {
  usePageTitle('Forgot password')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const form = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  })

  async function onSubmit(values: { email: string }) {
    setError('')
    setMessage('')
    try {
      const response = await api.post('/auth/forgot-password', { email: values.email.trim() })
      setMessage(response.data.message as string)
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm">
        <Logo />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Reset your password</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          OfficeTrack does not email password links. Your administrator resets employee passwords from the Employees screen and shares a temporary password with you.
        </p>
        <form className="mt-6 space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          {error ? <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
          {message ? <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">{message}</div> : null}
          <Field label="Work email" htmlFor="email" error={form.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...form.register('email')} />
          </Field>
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Request help
          </Button>
        </form>
        <Link to="/login" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>
      </div>
    </div>
  )
}

export function UnauthorizedPage() {
  usePageTitle('Access denied')
  const session = useSession()
  const destination = !session.data
    ? '/login'
    : session.data.user.role === 'ADMIN'
      ? '/admin/dashboard'
      : '/employee/dashboard'

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold">Access denied</h1>
        <p className="mt-2 text-sm text-muted-foreground">This area is outside your role. The request was stopped before any data was shown.</p>
        <Button className="mt-6" asChild>
          <Link to={destination}>Return to dashboard</Link>
        </Button>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  usePageTitle('Page not found')
  const session = useSession()
  const destination = !session.data
    ? '/login'
    : session.data.user.role === 'ADMIN'
      ? '/admin/dashboard'
      : '/employee/dashboard'

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-primary">404</p>
        <h1 className="mt-2 text-2xl font-semibold">This page is not on OfficeTrack</h1>
        <p className="mt-2 text-sm text-muted-foreground">The address may be mistyped, or the page may have moved.</p>
        <Button className="mt-6" asChild>
          <Link to={destination}>{session.data ? 'Return to dashboard' : 'Go to sign in'}</Link>
        </Button>
      </div>
    </div>
  )
}

export function ScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  )
}
