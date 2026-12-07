export type Role = 'ADMIN' | 'EMPLOYEE'
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED'

export type User = {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type AlertItem = {
  id: string
  issue: string
  serialNumber: number
  targetDate: string
  kind: 'overdue' | 'in_review'
}

export type Session = {
  user: User
  alerts: {
    overdue: number
    inReview: number
    items: AlertItem[]
  }
  token?: string
}

export type Person = {
  id: string
  name: string
  email?: string
}

export type Task = {
  id: string
  serialNumber: number
  date: string
  issue: string
  action: string
  targetDate: string
  status: TaskStatus
  remark: string | null
  latestComment: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  isOverdue: boolean
  assignee: Person | null
  createdBy: { id: string; name: string } | null
}

export type TaskComment = {
  id: string
  comment: string
  createdAt: string
  user: { id: string; name: string; role: Role }
}

export type TaskEvent = {
  id: string
  actionType: string
  oldValue: string | null
  newValue: string | null
  note: string | null
  createdAt: string
  changedBy: { id: string; name: string; role: Role }
}

export type TaskDetail = Task & {
  comments: TaskComment[]
  history: TaskEvent[]
}

export type PageResult<T> = {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export type TaskStats = {
  total: number
  completed: number
  pending: number
  inProgress: number
  inReview: number
  overdue: number
  completionPercentage: number
}

export type EmployeeRow = User & { stats: TaskStats }

export type EmployeeDetail = EmployeeRow & { recentTasks: Task[] }

export type EmployeeOption = {
  id: string
  name: string
  email: string
}

export type AdminDashboard = {
  kpis: {
    total: number
    completed: number
    pending: number
    inProgress: number
    inReview: number
    overdue: number
  }
  statusOverview: Array<{ status: TaskStatus; count: number }>
  completionTrend: Array<{ date: string; count: number }>
  employeePerformance: Array<
    {
      id: string
      name: string
      email: string
      isActive: boolean
    } & TaskStats
  >
  recentTasks: Task[]
  overdueTasks: Task[]
}

export type EmployeeDashboard = {
  kpis: {
    total: number
    pending: number
    inProgress: number
    inReview: number
    completed: number
    overdue: number
  }
  upcoming: Task[]
  overdueTasks: Task[]
  recentAssigned: Task[]
  recentUpdates: Task[]
}

export type Analytics = {
  period: string
  range: { from: string; to: string }
  kpis: {
    total: number
    completed: number
    completionRate: number
    pending: number
    inReview: number
    overdue: number
    inProgress: number
  }
  statusDistribution: Array<{ status: TaskStatus; count: number }>
  dailyCompletion: Array<{ date: string; count: number }>
  monthlyCompletion: Array<{ month: string; count: number }>
  employeePerformance: Array<
    { id: string; name: string; email: string; isActive: boolean } & TaskStats
  >
  assignedVsCompleted: Array<{ name: string; assigned: number; completed: number }>
}

export type ReportTask = Task & { reportRemark: string }

export type Report = {
  organizationName: string
  generatedAt: string
  today: string
  range: { from: string | null; to: string | null }
  summary: {
    total: number
    completed: number
    pending: number
    inProgress: number
    inReview: number
    overdue: number
  }
  total: number
  truncated: boolean
  tasks: ReportTask[]
}

export type HistoryItem = TaskEvent & {
  task: { id: string; serialNumber: number; issue: string; status: TaskStatus }
}
