import { useState, useEffect } from 'react'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  ScrollText, Loader, Search, ChevronLeft, ChevronRight,
  User, FileText, AlertTriangle, Shield, Eye, Trash2
} from 'lucide-react'

const ACTION_OPTIONS = [
  'admin_login', 'admin_register', 'admin_logout',
  'quiz_create', 'quiz_update', 'quiz_delete', 'quiz_activate', 'quiz_close', 'quiz_duplicate',
  'student_suspend', 'student_activate', 'student_reset_level',
  'announcement_create', 'announcement_delete',
  'bulk_upload', 'csv_export',
]

const ACTION_ICONS = {
  admin_login: Shield, admin_register: Shield, admin_logout: Shield,
  quiz_create: FileText, quiz_update: FileText, quiz_delete: Trash2, quiz_activate: Eye, quiz_close: Eye, quiz_duplicate: FileText,
  student_suspend: AlertTriangle, student_activate: User, student_reset_level: User,
  announcement_create: FileText, announcement_delete: Trash2,
  bulk_upload: FileText, csv_export: FileText,
}

const ACTION_COLORS = {
  admin_login: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20',
  admin_register: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20',
  admin_logout: 'text-neutral-600 bg-neutral-100 dark:bg-neutral-700',
  quiz_create: 'text-green-600 bg-green-50 dark:bg-green-900/20',
  quiz_update: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20',
  quiz_delete: 'text-red-600 bg-red-50 dark:bg-red-900/20',
  quiz_activate: 'text-green-600 bg-green-50 dark:bg-green-900/20',
  quiz_close: 'text-neutral-600 bg-neutral-100 dark:bg-neutral-700',
  quiz_duplicate: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20',
  student_suspend: 'text-red-600 bg-red-50 dark:bg-red-900/20',
  student_activate: 'text-green-600 bg-green-50 dark:bg-green-900/20',
  student_reset_level: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20',
  announcement_create: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20',
  announcement_delete: 'text-red-600 bg-red-50 dark:bg-red-900/20',
  bulk_upload: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20',
  csv_export: 'text-teal-600 bg-teal-50 dark:bg-teal-900/20',
}

export default function AdminActivityLogsPage() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, pages: 1 })

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchLogs() }, [page, actionFilter])

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = { page, limit: 50 }
      if (search) params.search = search
      if (actionFilter) params.action = actionFilter
      const res = await adminApi.get('/api/admin/activity-logs', { params })
      if (res.data.ok) {
        setLogs(res.data.logs)
        setPagination(res.data.pagination)
      }
    } catch { toast.error('Failed to load activity logs.') }
    finally { setLoading(false) }
  }

  const formatDate = (date) => {
    const d = new Date(date)
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' +
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-3 mb-6">
          <ScrollText className="h-7 w-7 text-indigo-600" />
          Activity Logs
        </h1>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
            <input type="text" placeholder="Search logs..." value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchLogs()} className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
          </div>
          <select value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1) }} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm">
            <option value="">All Actions</option>
            {ACTION_OPTIONS.map(a => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
          </select>
        </div>

        {/* Logs */}
        {loading ? (
          <div className="flex justify-center py-16"><Loader className="h-8 w-8 text-indigo-600 animate-spin" /></div>
        ) : logs.length === 0 ? (
          <div className="text-center py-16">
            <ScrollText className="h-12 w-12 mx-auto mb-3 text-neutral-300" />
            <p className="text-neutral-500">No activity logs found.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => {
              const Icon = ACTION_ICONS[log.action] || FileText
              const colorClass = ACTION_COLORS[log.action] || 'text-neutral-600 bg-neutral-100 dark:bg-neutral-700'
              return (
                <div key={log._id} className="bg-white dark:bg-neutral-800 rounded-xl px-5 py-4 border border-neutral-200 dark:border-neutral-700 flex items-start gap-4">
                  <div className={`p-2 rounded-lg shrink-0 ${colorClass}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-medium text-sm text-neutral-900 dark:text-white">{log.adminName || 'Admin'}</span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-700 text-neutral-500">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">{log.description}</p>
                    {log.targetId && (
                      <p className="text-xs text-neutral-400 mt-1">
                        Target: <span className="font-mono">{log.targetType} — {log.targetId}</span>
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-neutral-400 whitespace-nowrap shrink-0">{formatDate(log.createdAt)}</span>
                </div>
              )
            })}

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="flex items-center justify-center gap-4 pt-4">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-700 disabled:opacity-30">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="text-sm text-neutral-600 dark:text-neutral-400">Page {page} of {pagination.pages} ({pagination.total} total)</span>
                <button onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page >= pagination.pages} className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-700 disabled:opacity-30">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
