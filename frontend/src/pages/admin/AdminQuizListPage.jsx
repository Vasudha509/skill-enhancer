import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  PlusCircle, Loader, CheckCircle, Clock, XCircle, Calendar,
  Play, Square, Trash2, Edit, Search, Filter, Eye, EyeOff,
  Copy, Download, BarChart3
} from 'lucide-react'

const STATUS_COLORS = {
  draft: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  closed: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-700/30 dark:text-neutral-400',
}

const STATUS_ICONS = {
  draft: Clock,
  scheduled: Calendar,
  active: CheckCircle,
  closed: XCircle,
}

export default function AdminQuizListPage() {
  const [quizzes, setQuizzes] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [actionLoading, setActionLoading] = useState(null) // quizCode

  useEffect(() => {
    fetchQuizzes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter])

  const fetchQuizzes = async () => {
    try {
      setLoading(true)
      const params = {}
      if (statusFilter) params.status = statusFilter
      const res = await adminApi.get('/api/admin/quizzes', { params })
      if (res.data.ok) setQuizzes(res.data.quizzes)
    } catch (err) {
      console.error('Error fetching quizzes:', err)
      toast.error('Failed to load quizzes.')
    } finally {
      setLoading(false)
    }
  }

  const handleActivate = async (quizCode) => {
    setActionLoading(quizCode)
    try {
      const res = await adminApi.patch(`/api/admin/quizzes/${quizCode}/activate`)
      if (res.data.ok) {
        toast.success(res.data.message || 'Quiz activated! Students can now see it.')
        fetchQuizzes()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to activate.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleClose = async (quizCode) => {
    if (!window.confirm('Close this quiz? Students will no longer be able to attempt it.')) return
    setActionLoading(quizCode)
    try {
      const res = await adminApi.patch(`/api/admin/quizzes/${quizCode}/close`)
      if (res.data.ok) {
        toast.success('Quiz closed.')
        fetchQuizzes()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to close.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDuplicate = async (quizCode) => {
    setActionLoading(quizCode)
    try {
      const res = await adminApi.post(`/api/admin/quizzes/duplicate/${quizCode}`)
      if (res.data.ok) {
        toast.success(`Quiz duplicated as "${res.data.quiz.title}"`)
        fetchQuizzes()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to duplicate.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleExport = async (quizCode) => {
    try {
      const res = await adminApi.get(`/api/admin/quizzes/export/${quizCode}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `${quizCode}_results.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      toast.success('Results exported!')
    } catch {
      toast.error('Failed to export results.')
    }
  }

  const handleToggleVisibility = async (quizCode) => {
    setActionLoading(quizCode)
    try {
      const res = await adminApi.patch(`/api/admin/quizzes/${quizCode}/visibility`)
      if (res.data.ok) {
        toast.success(res.data.message)
        fetchQuizzes()
      }
    } catch {
      toast.error('Failed to toggle visibility.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (quizCode) => {
    if (!window.confirm('Are you sure you want to delete this quiz? This cannot be undone.')) return
    setActionLoading(quizCode)
    try {
      const res = await adminApi.delete(`/api/admin/quizzes/${quizCode}`)
      if (res.data.ok) {
        toast.success('Quiz deleted.')
        fetchQuizzes()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete.')
    } finally {
      setActionLoading(null)
    }
  }

  const filteredQuizzes = quizzes.filter(q =>
    q.title.toLowerCase().includes(filter.toLowerCase()) ||
    q.topic.toLowerCase().includes(filter.toLowerCase()) ||
    q.quizCode.toLowerCase().includes(filter.toLowerCase())
  )

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Manage Quizzes</h1>
          <Link to="/admin/quizzes/create" className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors text-sm">
            <PlusCircle className="h-4 w-4" />
            Create Quiz
          </Link>
        </div>
        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search quizzes..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-neutral-500" />
            {['', 'draft', 'scheduled', 'active', 'closed'].map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  statusFilter === s
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700'
                }`}
              >
                {s || 'All'}
              </button>
            ))}
          </div>
        </div>

        {/* Quiz List */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader className="h-8 w-8 text-indigo-600 animate-spin" />
          </div>
        ) : filteredQuizzes.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-neutral-500 dark:text-neutral-400 text-lg">No quizzes found.</p>
            <Link to="/admin/quizzes/create" className="inline-flex items-center gap-2 mt-4 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors">
              <PlusCircle className="h-5 w-5" />
              Create Your First Quiz
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredQuizzes.map((quiz) => {
              const StatusIcon = STATUS_ICONS[quiz.status] || Clock
              return (
                <div key={quiz.quizCode} className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700 hover:shadow-xl transition-shadow">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-neutral-900 dark:text-white truncate">{quiz.title}</h3>
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[quiz.status]}`}>
                          <StatusIcon className="h-3 w-3" />
                          {quiz.status.charAt(0).toUpperCase() + quiz.status.slice(1)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-500 dark:text-neutral-400">
                        {quiz.subject && <span>Subject: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.subject}</strong></span>}
                        <span>Topic: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.topic}</strong></span>
                        <span>Difficulty: <strong className="text-neutral-700 dark:text-neutral-200 capitalize">{quiz.difficulty}</strong></span>
                        <span>Questions: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.totalQuestions}</strong></span>
                        <span>Marks: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.totalMarks}</strong></span>
                        <span>Time: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.timeLimit} min</strong></span>
                        <span>Attempts: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.attemptCount || 0}</strong></span>
                      </div>
                      <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">Code: {quiz.quizCode}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <Link
                        to={`/admin/quizzes/edit/${quiz.quizCode}`}
                        className="flex items-center gap-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors"
                        title="Edit quiz"
                      >
                        <Edit className="h-4 w-4" />
                        Edit
                      </Link>
                      {(quiz.status === 'draft' || quiz.status === 'scheduled' || quiz.status === 'closed') && (
                        <button
                          onClick={() => handleActivate(quiz.quizCode)}
                          disabled={actionLoading === quiz.quizCode}
                          className="flex items-center gap-1 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                          title="Activate quiz for students"
                        >
                          {actionLoading === quiz.quizCode ? <Loader className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                          Activate
                        </button>
                      )}
                      {quiz.status === 'active' && (
                        <button
                          onClick={() => handleClose(quiz.quizCode)}
                          disabled={actionLoading === quiz.quizCode}
                          className="flex items-center gap-1 px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                          title="Close quiz"
                        >
                          {actionLoading === quiz.quizCode ? <Loader className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />}
                          Close
                        </button>
                      )}
                      <button
                        onClick={() => handleDuplicate(quiz.quizCode)}
                        disabled={actionLoading === quiz.quizCode}
                        className="flex items-center gap-1 px-3 py-2 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-200 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        title="Duplicate quiz"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleExport(quiz.quizCode)}
                        className="flex items-center gap-1 px-3 py-2 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-200 rounded-lg text-sm font-medium transition-colors"
                        title="Export results CSV"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleToggleVisibility(quiz.quizCode)}
                        disabled={actionLoading === quiz.quizCode}
                        className="flex items-center gap-1 px-3 py-2 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-200 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        title={quiz.isVisible === false ? 'Make visible' : 'Hide from students'}
                      >
                        {quiz.isVisible === false ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      {quiz.status !== 'active' && (
                        <button
                          onClick={() => handleDelete(quiz.quizCode)}
                          disabled={actionLoading === quiz.quizCode}
                          className="flex items-center gap-1 px-3 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                          title="Delete quiz"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
