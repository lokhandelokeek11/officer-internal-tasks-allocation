import {
  BarChart3,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  PlusCircle,
  Settings,
  UserRound,
  Users,
} from 'lucide-react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ErrorState } from '@/components/feedback'
import { AppShell } from '@/components/layout/app-shell'
import { useSession } from '@/lib/session'
import { AccountPage } from '@/pages/account'
import { AnalyticsPage } from '@/pages/admin/analytics'
import { AdminDashboardPage } from '@/pages/admin/dashboard'
import { EmployeesPage } from '@/pages/admin/employees'
import { ReportsPage } from '@/pages/admin/reports'
import { AdminTaskDetailPage, CreateTaskPage, EditTaskPage } from '@/pages/admin/task-editor'
import { AdminTasksPage } from '@/pages/admin/tasks'
import { ForgotPasswordPage, LoginPage, NotFoundPage, ScreenLoader, UnauthorizedPage } from '@/pages/auth-pages'
import { EmployeeDashboardPage, EmployeeHistoryPage, EmployeeTaskDetailPage, EmployeeTasksPage } from '@/pages/employee/pages'

function AdminLayout() {
  const session = useSession()
  if (session.isLoading) return <ScreenLoader />
  if (session.isError) {
    return (
      <div className="p-8">
        <ErrorState error={session.error} onRetry={() => void session.refetch()} />
      </div>
    )
  }
  if (!session.data) return <Navigate to="/login" replace />
  if (session.data.user.role !== 'ADMIN') return <Navigate to="/unauthorized" replace />

  return (
    <AppShell
      session={session.data}
      searchPath="/admin/tasks"
      profilePath="/admin/settings"
      items={[
        { to: '/admin/dashboard', label: 'Dashboard', short: 'Home', icon: <LayoutDashboard className="h-4 w-4" />, end: true, primary: true },
        { to: '/admin/tasks', label: 'All Tasks', short: 'Tasks', icon: <ClipboardList className="h-4 w-4" />, end: true, primary: true },
        { to: '/admin/tasks/create', label: 'Create Task', short: 'New', icon: <PlusCircle className="h-4 w-4" />, end: true, primary: true },
        { to: '/admin/employees', label: 'Employees', short: 'People', icon: <Users className="h-4 w-4" />, primary: true },
        { to: '/admin/analytics', label: 'Analytics', short: 'Charts', icon: <BarChart3 className="h-4 w-4" /> },
        { to: '/admin/reports', label: 'Reports', short: 'Reports', icon: <FileText className="h-4 w-4" /> },
        { to: '/admin/settings', label: 'Settings', short: 'Settings', icon: <Settings className="h-4 w-4" /> },
      ]}
    />
  )
}

function EmployeeLayout() {
  const session = useSession()
  if (session.isLoading) return <ScreenLoader />
  if (session.isError) {
    return (
      <div className="p-8">
        <ErrorState error={session.error} onRetry={() => void session.refetch()} />
      </div>
    )
  }
  if (!session.data) return <Navigate to="/login" replace />
  if (session.data.user.role !== 'EMPLOYEE') return <Navigate to="/admin/dashboard" replace />

  return (
    <AppShell
      session={session.data}
      searchPath="/employee/tasks"
      profilePath="/employee/profile"
      items={[
        { to: '/employee/dashboard', label: 'My Dashboard', short: 'Home', icon: <LayoutDashboard className="h-4 w-4" />, end: true, primary: true },
        { to: '/employee/tasks', label: 'My Tasks', short: 'Tasks', icon: <ClipboardList className="h-4 w-4" />, end: true, primary: true },
        { to: '/employee/history', label: 'My History', short: 'History', icon: <History className="h-4 w-4" />, primary: true },
        { to: '/employee/profile', label: 'My Profile', short: 'Profile', icon: <UserRound className="h-4 w-4" />, primary: true },
      ]}
    />
  )
}

function HomeRedirect() {
  const session = useSession()
  if (session.isLoading) return <ScreenLoader />
  if (!session.data) return <Navigate to="/login" replace />
  return <Navigate to={session.data.user.role === 'ADMIN' ? '/admin/dashboard' : '/employee/dashboard'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route element={<AdminLayout />}>
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/tasks" element={<AdminTasksPage />} />
        <Route path="/admin/tasks/create" element={<CreateTaskPage />} />
        <Route path="/admin/tasks/:id" element={<AdminTaskDetailPage />} />
        <Route path="/admin/tasks/:id/edit" element={<EditTaskPage />} />
        <Route path="/admin/employees" element={<EmployeesPage />} />
        <Route path="/admin/analytics" element={<AnalyticsPage />} />
        <Route path="/admin/reports" element={<ReportsPage />} />
        <Route path="/admin/settings" element={<AccountPage mode="admin" />} />
      </Route>
      <Route element={<EmployeeLayout />}>
        <Route path="/employee/dashboard" element={<EmployeeDashboardPage />} />
        <Route path="/employee/tasks" element={<EmployeeTasksPage />} />
        <Route path="/employee/tasks/:id" element={<EmployeeTaskDetailPage />} />
        <Route path="/employee/history" element={<EmployeeHistoryPage />} />
        <Route path="/employee/profile" element={<AccountPage mode="employee" />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
