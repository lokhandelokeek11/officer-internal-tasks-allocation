import { Bell, LogOut, Menu, Search, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Logo } from '@/components/logo'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { api, clearAuthToken, getErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Session, Task } from '@/types'

export type ShellItem = {
  to: string
  label: string
  short: string
  icon: ReactNode
  end?: boolean
  primary?: boolean
}

export function AppShell({
  session,
  searchPath,
  profilePath,
  items,
}: {
  session: Session
  searchPath: string
  profilePath: string
  items: ShellItem[]
}) {
  const user = session.user
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [notifications, setNotifications] = useState<Task[]>([])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  useEffect(() => {
    const path = user?.role === 'ADMIN' ? '/admin/dashboard' : '/employee/dashboard'
    void api.get(path).then((response) => {
      const data = response.data.data as { overdueTasks?: Task[]; recentTasks?: Task[] }
      setNotifications(data.overdueTasks ?? data.recentTasks?.filter((task) => task.status !== 'COMPLETED').slice(0, 5) ?? [])
    }).catch(() => setNotifications([]))
  }, [user?.role])

  const bottomItems = items.filter((item) => item.primary)

  async function logout() {
    try {
      await api.post('/auth/logout')
      clearAuthToken()
      navigate('/login', { replace: true })
      window.location.reload()
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return
    navigate(`${searchPath}?search=${encodeURIComponent(trimmed)}`)
    setQuery('')
    setSearchOpen(false)
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card md:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                  isActive && 'bg-accent text-primary',
                )
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-border p-4">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button className="absolute inset-0 bg-slate-900/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-[min(18rem,88vw)] flex-col bg-card pb-[env(safe-area-inset-bottom)] shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4 pt-[env(safe-area-inset-top)]">
              <Logo />
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 items-center gap-3 rounded-lg px-3 text-base font-medium text-muted-foreground',
                      isActive && 'bg-accent text-primary',
                    )
                  }
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-border p-4">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              <Button variant="outline" className="mt-3 w-full" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" />
                Log out
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="flex h-14 items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <form onSubmit={submitSearch} className="hidden min-w-0 flex-1 md:block md:max-w-md">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search tasks"
                  className="pl-9"
                  aria-label="Search tasks"
                />
              </div>
            </form>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold md:hidden">OfficeTrack</p>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label={searchOpen ? 'Close search' : 'Search tasks'}
                aria-expanded={searchOpen}
                onClick={() => setSearchOpen((value) => !value)}
              >
                {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
                    <Bell className="h-5 w-5" />
                    {notifications.length > 0 ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" /> : null}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {notifications.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-muted-foreground">No overdue tasks right now.</p>
                  ) : (
                    notifications.map((task) => (
                      <DropdownMenuItem key={task.id} asChild>
                        <Link to={user.role === 'ADMIN' ? `/admin/tasks/${task.id}` : `/employee/tasks/${task.id}`} className="block max-w-full">
                          <span className="block max-w-[16rem] truncate font-medium">{task.issue}</span>
                          <span className="mt-1 flex items-center gap-2">
                            <StatusBadge status={task.status} overdue={task.isOverdue} />
                            <span className="text-xs text-muted-foreground">{formatDate(task.targetDate)}</span>
                          </span>
                        </Link>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex h-11 max-w-[11rem] items-center gap-2 rounded-lg px-1 text-left hover:bg-secondary sm:px-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden min-w-0 sm:block">
                      <span className="block truncate text-sm font-medium">{user.name}</span>
                      <span className="block text-xs text-muted-foreground">{user.role === 'ADMIN' ? 'Administrator' : 'Employee'}</span>
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem asChild>
                    <Link to={profilePath}>Account settings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void logout()}>Log out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          {searchOpen ? (
            <form onSubmit={submitSearch} className="border-t border-border px-3 py-2 md:hidden">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search tasks"
                  className="pl-9"
                  aria-label="Search tasks"
                />
              </div>
            </form>
          ) : null}
        </header>
        <main className="min-w-0 px-4 py-5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${bottomItems.length}, minmax(0, 1fr))` }}>
          {bottomItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground',
                  isActive && 'text-primary',
                )
              }
            >
              {item.icon}
              {item.short}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
