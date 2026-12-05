import { Router } from 'express'
import { config } from '../config'
import { asyncHandler } from '../lib/async-handler'
import {
  analyticsQuerySchema,
  cleanQuery,
  commentSchema,
  createEmployeeSchema,
  createTaskSchema,
  dashboardQuerySchema,
  employeeListQuerySchema,
  employeeStatusSchema,
  idParamSchema,
  reportQuerySchema,
  resetPasswordSchema,
  reviewTaskSchema,
  taskListQuerySchema,
  updateEmployeeSchema,
  updateTaskSchema,
} from '../lib/validators'
import { requireAuth, requireRole } from '../middleware/auth'
import { getAnalytics, getReport } from '../services/analytics.service'
import { adminDashboard } from '../services/dashboard.service'
import {
  createEmployee,
  getEmployee,
  listEmployees,
  resetEmployeePassword,
  setEmployeeStatus,
  updateEmployee,
} from '../services/employee.service'
import {
  addComment,
  createTask,
  getTask,
  listTasks,
  reviewTask,
  softDeleteTask,
  updateTask,
} from '../services/task.service'

export const adminRouter = Router()

adminRouter.use(requireAuth, requireRole('ADMIN'))

adminRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const query = dashboardQuerySchema.parse(cleanQuery(req.query))
    const data = await adminDashboard(query.trend)
    res.json({ success: true, data })
  }),
)

adminRouter.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const query = taskListQuerySchema.parse(cleanQuery(req.query))
    const data = await listTasks(query)
    res.json({ success: true, data })
  }),
)

adminRouter.post(
  '/tasks',
  asyncHandler(async (req, res) => {
    const body = createTaskSchema.parse(req.body)
    const data = await createTask(body, req.user!.id)
    res.status(201).json({ success: true, message: 'Task created', data })
  }),
)

adminRouter.get(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const data = await getTask(params.id, req.user!)
    res.json({ success: true, data })
  }),
)

adminRouter.put(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = updateTaskSchema.parse(req.body)
    const data = await updateTask(params.id, body, req.user!.id)
    res.json({ success: true, message: 'Task updated', data })
  }),
)

adminRouter.delete(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    await softDeleteTask(params.id, req.user!.id)
    res.json({ success: true, message: 'Task deleted', data: null })
  }),
)

adminRouter.post(
  '/tasks/:id/comments',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = commentSchema.parse(req.body)
    const data = await addComment(params.id, req.user!, body.comment)
    res.status(201).json({ success: true, message: 'Remark added', data })
  }),
)

adminRouter.patch(
  '/tasks/:id/review',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = reviewTaskSchema.parse(req.body)
    const data = await reviewTask(params.id, req.user!.id, body.action, body.note)
    res.json({
      success: true,
      message: body.action === 'approve' ? 'Task approved' : 'Task returned for correction',
      data,
    })
  }),
)

adminRouter.get(
  '/employees',
  asyncHandler(async (req, res) => {
    const query = employeeListQuerySchema.parse(cleanQuery(req.query))
    const data = await listEmployees(query)
    res.json({ success: true, data })
  }),
)

adminRouter.post(
  '/employees',
  asyncHandler(async (req, res) => {
    const body = createEmployeeSchema.parse(req.body)
    const data = await createEmployee(body)
    res.status(201).json({ success: true, message: 'Employee account created', data })
  }),
)

adminRouter.get(
  '/employees/:id',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const data = await getEmployee(params.id)
    res.json({ success: true, data })
  }),
)

adminRouter.put(
  '/employees/:id',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = updateEmployeeSchema.parse(req.body)
    const data = await updateEmployee(params.id, body)
    res.json({ success: true, message: 'Employee updated', data })
  }),
)

adminRouter.patch(
  '/employees/:id/status',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = employeeStatusSchema.parse(req.body)
    const data = await setEmployeeStatus(params.id, body.isActive, req.user!.id)
    res.json({
      success: true,
      message: body.isActive ? 'Employee activated' : 'Employee deactivated',
      data,
    })
  }),
)

adminRouter.post(
  '/employees/:id/reset-password',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = resetPasswordSchema.parse(req.body)
    await resetEmployeePassword(params.id, body.password)
    res.json({ success: true, message: 'Password reset', data: null })
  }),
)

adminRouter.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const query = analyticsQuerySchema.parse(cleanQuery(req.query))
    const data = await getAnalytics(query.period, query.from, query.to)
    res.json({ success: true, data })
  }),
)

adminRouter.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const query = reportQuerySchema.parse(cleanQuery(req.query))
    const data = await getReport(query)
    res.json({ success: true, data })
  }),
)

adminRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      data: {
        organizationName: config.organizationName,
        timezone: config.timezone,
      },
    })
  }),
)
