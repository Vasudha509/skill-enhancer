import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '../../contexts/AdminAuthContext'
import {
  Shield, LayoutDashboard, PlusCircle, List, Users,
  BarChart3, LogOut, ChevronRight, Database,
  ScrollText, Megaphone, TrendingUp
} from 'lucide-react'

const sidebarItems = [
  { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Create Quiz', path: '/admin/quizzes/create', icon: PlusCircle },
  { name: 'Manage Quizzes', path: '/admin/quizzes', icon: List },
  { name: 'Students', path: '/admin/students', icon: Users },
  { name: 'Results', path: '/admin/results', icon: BarChart3 },
  { name: 'Question Bank', path: '/admin/question-bank', icon: Database },
  { name: 'Announcements', path: '/admin/announcements', icon: Megaphone },
  { name: 'Activity Logs', path: '/admin/activity-logs', icon: ScrollText },
]

export default function AdminLayout({ children }) {
  const { admin, logout } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  const isActive = (path) => {
    if (path === '/admin/quizzes' && location.pathname === '/admin/quizzes') return true
    if (path === '/admin/quizzes/create' && location.pathname === '/admin/quizzes/create') return true
    if (path !== '/admin/quizzes' && path !== '/admin/quizzes/create') {
      return location.pathname.startsWith(path)
    }
    return false
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-neutral-900 flex">
      {/* Sidebar — desktop */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-indigo-800 text-white shrink-0 sticky top-0 h-screen">
        {/* Brand */}
        <div className="px-6 py-6 border-b border-indigo-700">
          <Link to="/admin/dashboard" className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-xl">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Admin Panel</h1>
              <p className="text-xs text-indigo-300">SkillEnhancer</p>
            </div>
          </Link>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item.path)
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/30'
                    : 'text-indigo-200 hover:bg-indigo-700/50 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {item.name}
                {active && <ChevronRight className="h-4 w-4 ml-auto" />}
              </Link>
            )
          })}
        </nav>

        {/* User section */}
        <div className="px-4 py-4 border-t border-indigo-700">
          <div className="flex items-center gap-3 px-4 mb-3">
            <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center text-sm font-bold">
              {admin?.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{admin?.name || 'Admin'}</p>
              <p className="text-xs text-indigo-300 truncate">{admin?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2.5 w-full text-sm text-indigo-200 hover:bg-indigo-700/50 hover:text-white rounded-xl transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile top bar */}
        <header className="lg:hidden bg-indigo-700 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <Link to="/admin/dashboard" className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            <span className="font-bold">Admin Panel</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-xs text-indigo-200">{admin?.name}</span>
            <button onClick={handleLogout} className="p-2 hover:bg-indigo-600 rounded-lg transition-colors">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Mobile bottom nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-neutral-800 border-t border-neutral-200 dark:border-neutral-700 z-30 overflow-x-auto">
          <div className="flex h-16 min-w-max px-2">
            {sidebarItems.slice(0, 6).map((item) => {
              const Icon = item.icon
              const active = isActive(item.path)
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center text-xs font-medium transition-colors px-3 ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <Icon className={`h-5 w-5 mb-0.5 ${active ? 'scale-110' : ''} transition-transform`} />
                  <span className="truncate max-w-[60px]">{item.name}</span>
                </Link>
              )
            })}
          </div>
        </nav>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-8 pb-20 lg:pb-8">
          {children}
        </main>
      </div>
    </div>
  )
}
