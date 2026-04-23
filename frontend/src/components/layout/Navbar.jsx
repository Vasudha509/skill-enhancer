import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { 
  Brain, 
  LogOut, 
  Menu, 
  X, 
  Sun, 
  Moon,
  LayoutDashboard,
  BookOpen,
  BarChart3,
  ChevronRight
} from 'lucide-react'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Only essential navigation items for navbar
  const mainNavItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Quiz', path: '/quiz-selection', icon: Brain },
    { name: 'Learning', path: '/learning', icon: BookOpen },
    { name: 'Analytics', path: '/analytics', icon: BarChart3 },
  ]

  // All other navigation items for mobile menu
  const allNavItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Quiz', path: '/quiz-selection', icon: Brain },
    { name: 'Learning', path: '/learning', icon: BookOpen },
    { name: 'Analytics', path: '/analytics', icon: BarChart3 },
    { name: 'Learning Path', path: '/learning-path' },
    { name: 'Reviews', path: '/reviews' },
    { name: 'Advanced Analytics', path: '/advanced-analytics' },
    { name: 'Leaderboard', path: '/leaderboard' },
    { name: 'Study Groups', path: '/study-groups' },
    { name: 'Resources', path: '/content-recommendations' },
    { name: 'Progress Reports', path: '/progress-reports' },
    { name: 'Quiz Templates', path: '/quiz-templates' },
  ]

  const handleLogout = () => {
    logout()
    setMobileMenuOpen(false)
    navigate('/login')
  }

  const closeMobileMenu = () => {
    setMobileMenuOpen(false)
  }

  const isActive = (path) => {
    return location.pathname === path
  }

  if (!user) {
    return null
  }

  return (
    <>
      {/* Desktop Navbar - Minimalist Glass Morphism */}
      <nav className="glass-card sticky top-0 z-40 border-b border-neutral-200/50 dark:border-neutral-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            
            {/* Left Side - Logo + Navigation */}
            <div className="flex items-center space-x-8">
              {/* Logo */}
              <Link to="/dashboard" className="flex items-center space-x-3 group">
                <div className="p-2 rounded-soft bg-gradient-to-br from-primary-500 to-accent-500 transition-transform group-hover:scale-105">
                  <Brain className="h-6 w-6 text-white" />
                </div>
                <div className="hidden sm:block">
                  <span className="text-xl font-bold gradient-text">SkillEnhancer</span>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Learn Smarter</p>
                </div>
              </Link>

              {/* Navigation - Desktop Only */}
              <div className="hidden lg:flex items-center space-x-1">
                {mainNavItems.map((item) => {
                  const Icon = item.icon
                  const active = isActive(item.path)
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`flex items-center space-x-2 px-4 py-2 rounded-soft text-sm font-medium transition-all duration-200 ${
                        active
                          ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                          : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-50'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.name}</span>
                    </Link>
                  )
                })}
              </div>
            </div>

            {/* Right Side - Actions */}
            <div className="flex items-center space-x-2">
              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="p-2.5 rounded-soft text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all duration-200"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </button>

              {/* User Menu - Desktop */}
              <div className="hidden md:flex items-center space-x-3 pl-3 ml-3 border-l border-neutral-200 dark:border-neutral-700">
                {/* User Avatar */}
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white font-semibold text-sm">
                    {user.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="hidden xl:block text-left">
                    <div className="text-sm font-medium text-neutral-900 dark:text-neutral-50">
                      {user.name}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {user.email}
                    </div>
                  </div>
                </div>

                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-soft text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200"
                  title="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2.5 rounded-soft text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all duration-200"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden animate-fade-in"
          onClick={closeMobileMenu}
        />
      )}

      {/* Mobile Menu Sidebar */}
      <div
        className={`fixed top-0 right-0 bottom-0 w-80 bg-white dark:bg-neutral-900 shadow-2xl z-50 transform transition-transform duration-300 ease-in-out lg:hidden ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Mobile Header */}
          <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center space-x-2">
              <div className="p-1.5 rounded-soft bg-gradient-to-br from-primary-500 to-accent-500">
                <Brain className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-bold gradient-text">SkillEnhancer</span>
            </div>
            <button
              onClick={closeMobileMenu}
              className="p-2 rounded-soft text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* User Info */}
          <div className="p-4 bg-gradient-to-br from-primary-500 to-accent-500">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-xl font-bold text-white border-2 border-white/30">
                {user.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-white truncate">{user.name}</div>
                <div className="text-xs text-white/90 truncate">{user.email}</div>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="flex-1 overflow-y-auto py-2">
            {allNavItems.map((item) => {
              const active = isActive(item.path)
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={closeMobileMenu}
                  className={`flex items-center justify-between px-4 py-3 mx-2 my-1 rounded-soft transition-all duration-200 ${
                    active
                      ? 'bg-primary-50 dark:bg-primary-900/20 border-l-4 border-primary-500'
                      : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <span
                    className={`font-medium ${
                      active
                        ? 'text-primary-700 dark:text-primary-300'
                        : 'text-neutral-900 dark:text-neutral-50'
                    }`}
                  >
                    {item.name}
                  </span>
                  <ChevronRight
                    className={`h-5 w-5 ${
                      active ? 'text-primary-600 dark:text-primary-400' : 'text-neutral-400'
                    }`}
                  />
                </Link>
              )
            })}
          </div>

          {/* Mobile Footer */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 p-4">
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-soft hover:bg-red-100 dark:hover:bg-red-900/30 transition-all duration-200 font-medium"
            >
              <LogOut className="h-5 w-5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    </>
  )
}