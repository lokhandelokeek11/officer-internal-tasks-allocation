import { Router } from 'express'
import { asyncHandler } from '../lib/async-handler'
import {
  cleanQuery,
  commentSchema,
  employeeStatusActionSchema,
  employeeWorkSchema,
  historyQuerySchema,
  idParamSchema,
  taskListQuerySchema,
} from '../lib/validators'
import { requireAuth, requireRole } from '../middleware/auth'
import { employeeDashboard } from '../services/dashboard.service'
import { employeeHistory, employeeProfile } from '../services/employee.service'
import { addComment, changeEmployeeStatus, getTask, listTasks, recordEmployeeWork } from '../services/task.service'

export const employeeRouter = Router()

employeeRouter.use(requireAuth, requireRole('EMPLOYEE'))

employeeRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const data = await employeeDashboard(req.user!.id)
    res.json({ success: true, data })
  }),
)

employeeRouter.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const query = taskListQuerySchema.parse(cleanQuery(req.query))
    const data = await listTasks(query, req.user!.id)
    res.json({ success: true, data })
  }),
)

employeeRouter.get(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const data = await getTask(params.id, req.user!)
    res.json({ success: true, data })
  }),
)

employeeRouter.put(
  '/tasks/:id/work',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = employeeWorkSchema.parse(req.body)
    const data = await recordEmployeeWork(params.id, req.user!.id, body)
    res.json({ success: true, message: 'Work saved', data })
  }),
)

employeeRouter.patch(
  '/tasks/:id/status',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = employeeStatusActionSchema.parse(req.body)
    const data = await changeEmployeeStatus(params.id, req.user!.id, body.action)
    res.json({
      success: true,
      message: body.action === 'start' ? 'Task started' : 'Task submitted for review',
      data,
    })
  }),
)

employeeRouter.post(
  '/tasks/:id/comments',
  asyncHandler(async (req, res) => {
    const params = idParamSchema.parse(req.params)
    const body = commentSchema.parse(req.body)
    const data = await addComment(params.id, req.user!, body.comment)
    res.status(201).json({ success: true, message: 'Remark added', data })
  }),
)

employeeRouter.get(
  '/history',
  asyncHandler(async (req, res) => {
    const query = historyQuerySchema.parse(cleanQuery(req.query))
    const data = await employeeHistory(req.user!.id, query.page, query.pageSize)
    res.json({ success: true, data })
  }),
)

employeeRouter.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const data = await employeeProfile(req.user!.id)
    res.json({ success: true, data })
  }),
)
