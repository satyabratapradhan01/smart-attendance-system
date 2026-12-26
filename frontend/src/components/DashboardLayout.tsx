import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  Building,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Users,
  X,
} from 'lucide-react'
import { BrandLogo } from './BrandLogo'
import { useAuth } from '../context/useAuth'
import { api, getApiErrorMessage } from '../lib/api'

interface NotificationItem {
  id: string
  title: string
  message: string
  type: 'INFO' | 'WARNING' | 'ALERT'
  isRead: boolean
  createdAt: string
}

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
}

export function DashboardLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  const { user, unreadNotifications, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loadingNotifs, setLoadingNotifs] = useState(false)
  const [notifError, setNotifError] = useState<string | null>(null)
  const bellContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!bellOpen) return
    const onMouseDown = (event: MouseEvent) => {
      if (
        bellContainerRef.current &&
        !bellContainerRef.current.contains(event.target as Node)
      ) {
        setBellOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBellOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [bellOpen])

  const navItems: NavItem[] =
    user?.role === 'ADMIN'
      ? [
          { to: '/admin', label: 'Analytics', icon: LayoutDashboard, end: true },
          { to: '/admin/users', label: 'Users & Devices', icon: Users },
          { to: '/admin/departments', label: 'Departments & Classes', icon: Building },
          { to: '/admin/subjects', label: 'Subjects', icon: BookOpen },
        ]
      : user?.role === 'TEACHER'
        ? [
            { to: '/teacher', label: 'Teaching Hub', icon: LayoutDashboard, end: true },
            { to: '/teacher/records', label: 'Records & Override', icon: ClipboardCheck },
            { to: '/teacher/reports', label: 'Excel Reports', icon: FileSpreadsheet },
          ]
        : [
            { to: '/student', label: 'My Summary', icon: LayoutDashboard, end: true },
            { to: '/student/scan', label: 'Scan QR', icon: QrCode },
            { to: '/student/history', label: 'History', icon: History },
          ]

  const handleToggleBell = () => {
    const nextOpen = !bellOpen
    setBellOpen(nextOpen)
    if (nextOpen) {
      setLoadingNotifs(true)
      setNotifError(null)
      void api
        .get<{ success: boolean; notifications: NotificationItem[] }>('/notifications')
        .then((res) => setNotifications(res.data.notifications))
        .catch((err) =>
          setNotifError(getApiErrorMessage(err, 'Failed to load notifications')),
        )
        .finally(() => setLoadingNotifs(false))
    }
  }

  const handleMarkAllRead = async () => {
    setNotifError(null)
    try {
      await api.post('/notifications/read-all')
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      await refreshUser()
    } catch (err) {
      setNotifError(getApiErrorMessage(err, 'Failed to mark notifications as read'))
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const roleBadgeClass =
    user?.role === 'ADMIN'
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
      : user?.role === 'TEACHER'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-slate-100 text-slate-700 border-slate-200'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Fixed collapsible left sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <BrandLogo size={36} className="shadow-sm rounded-[10px]" />
            {!collapsed && (
              <div className="truncate">
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  Grow Tech
                </span>
                <span className="block text-[11px] font-medium text-slate-500">
                  Zero-Proxy QR
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          {!collapsed && user && (
            <div className="mb-2 rounded-lg bg-slate-50 px-3 py-2">
              <p className="truncate text-xs font-semibold text-slate-800">{user.fullName}</p>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Branch badge */}
            {user && (
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 sm:inline-flex">
                <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                {user.branch.name}
              </span>
            )}

            {/* User role pill */}
            {user && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide ${roleBadgeClass}`}
              >
                {user.role}
              </span>
            )}

            {/* Notification Bell */}
            <div ref={bellContainerRef} className="relative">
              <button
                type="button"
                onClick={handleToggleBell}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifError && (
                      <div className="border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-700">
                        {notifError}
                      </div>
                    )}
                    {loadingNotifs ? (
                      <p className="p-4 text-center text-xs text-slate-500">Loading...</p>
                    ) : notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 ${n.isRead ? 'bg-white' : 'bg-indigo-50/40'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                            {!n.isRead && (
                              <span className="h-2 w-2 rounded-full bg-indigo-600" />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
