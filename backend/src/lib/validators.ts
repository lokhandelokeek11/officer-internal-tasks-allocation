import { z } from 'zod'

export const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }, 'Use a valid date')

const passwordSchema = z
  .string()
  .min(7, 'Password must be at least 7 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/[0-9]/, 'Password must include a number')

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(1, 'Password is required').max(72),
  rememberMe: z.boolean().optional().default(false),
})

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
})

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(72),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  })

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
})

export const createEmployeeSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.string().trim().email('Enter a valid email address').max(254),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Enter a valid email address').max(254),
})

export const employeeStatusSchema = z.object({
  isActive: z.boolean(),
})

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export const createTaskSchema = z
  .object({
    date: dateString,
    issue: z.string().trim().min(1, 'Issue is required').max(2000),
    assigneeId: z.string().uuid('Select an employee'),
    targetDate: dateString,
  })
  .refine((value) => value.targetDate >= value.date, {
    message: 'Target date cannot be earlier than the task date',
    path: ['targetDate'],
  })

export const updateTaskSchema = z
  .object({
    date: dateString.optional(),
    issue: z.string().trim().min(1, 'Issue is required').max(2000).optional(),
    assigneeId: z.string().uuid('Select an employee').optional(),
    targetDate: dateString.optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: 'No changes to save',
  })

export const reviewTaskSchema = z.object({
  action: z.enum(['approve', 'request_changes']),
  note: z.string().trim().max(2000).optional(),
})

export const employeeStatusActionSchema = z.object({
  action: z.enum(['start', 'submit']),
})

export const employeeWorkSchema = z.object({
  action: z.string().trim().min(1, 'Write the action you took').max(5000),
  remark: z.string().trim().max(2000).optional(),
})

export const commentSchema = z.object({
  comment: z.string().trim().min(1, 'Remark cannot be empty').max(2000),
})

const taskStatusSchema = z.enum(['PENDING', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED'])

export const taskListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(200).optional(),
  status: taskStatusSchema.optional(),
  assigneeId: z.string().uuid().optional(),
  dateFrom: dateString.optional(),
  dateTo: dateString.optional(),
  targetFrom: dateString.optional(),
  targetTo: dateString.optional(),
  sortBy: z.enum(['targetDate', 'createdAt', 'date', 'serialNumber']).default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  view: z.enum(['overdue']).optional(),
})

export const employeeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(200).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  purpose: z.enum(['options']).optional(),
})

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export const dashboardQuerySchema = z.object({
  trend: z.enum(['7d', '30d', '90d']).default('30d'),
})

export const analyticsQuerySchema = z.object({
  period: z.enum(['today', 'week', 'month', '30d', '90d', 'custom']).default('30d'),
  from: dateString.optional(),
  to: dateString.optional(),
})

export const reportQuerySchema = z.object({
  from: dateString.optional(),
  to: dateString.optional(),
  employeeId: z.string().uuid().optional(),
  status: taskStatusSchema.optional(),
  view: z.enum(['overdue']).optional(),
})

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid identifier'),
})

export function cleanQuery(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null) return {}
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    const raw = Array.isArray(value) ? value[0] : value
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (trimmed !== '') result[key] = trimmed
      continue
    }
    if (raw !== undefined) result[key] = raw
  }
  return result
}
