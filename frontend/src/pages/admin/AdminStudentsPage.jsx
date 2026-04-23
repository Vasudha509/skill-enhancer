import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  Users, Loader, Search, Mail, Calendar, Award, Brain,
  ChevronLeft, ChevronRight, Eye, TrendingUp, User,
  Ban, ShieldCheck, RotateCcw, AlertTriangle
} from 'lucide-react'

export default function AdminStudentsPage() {
  const [students, setStudents] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  // Student detail modal
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [studentDetail, setStudentDetail] = useState(null)

  useEffect(() => {
    fetchStudents()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter])

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStudents = async () => {
    try {
      setLoading(true)
      const params = { page, limit: 20 }
      if (search) params.search = search
      if (statusFilter) params.status = statusFilter
      const res = await adminApi.get('/api/admin/students', { params })
      if (res.data.ok) {
        setStudents(res.data.students)
        setTotal(res.data.total)
        setTotalPages(res.data.totalPages)
      }
    } catch (err) {
      console.error('Error fetching students:', err)
      toast.error('Failed to load students.')
    } finally {
      setLoading(false)
    }
  }

  const fetchStats = async () => {
    try {
      const res = await adminApi.get('/api/admin/students/stats')
      if (res.data.ok) setStats(res.data.stats)
    } catch (err) {
      console.error('Error fetching student stats:', err)
    }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    setPage(1)
    fetchStudents()
  }

  const viewStudentDetail = async (studentId) => {
    setSelectedStudent(studentId)
    setDetailLoading(true)
    try {
      const res = await adminApi.get(`/api/admin/students/${studentId}`)
      if (res.data.ok) {
        setStudentDetail(res.data)
      }
    } catch {
      toast.error('Failed to load student details.')
    } finally {
      setDetailLoading(false)
    }
  }

  const closeDetail = () => {
    setSelectedStudent(null)
    setStudentDetail(null)
  }

  const handleSuspend = async (studentId) => {
    if (!window.confirm('Suspend this student? They will not be able to log in.')) return
    try {
      const res = await adminApi.patch(`/api/admin/students/${studentId}/suspend`)
      if (res.data.ok) { toast.success('Student suspended.'); fetchStudents() }
    } catch { toast.error('Failed to suspend student.') }
  }

  const handleActivate = async (studentId) => {
    try {
      const res = await adminApi.patch(`/api/admin/students/${studentId}/activate`)
      if (res.data.ok) { toast.success('Student activated.'); fetchStudents() }
    } catch { toast.error('Failed to activate student.') }
  }

  const handleResetLevel = async (studentId) => {
    if (!window.confirm('Reset this student\'s level and XP to initial values?')) return
    try {
      const res = await adminApi.patch(`/api/admin/students/${studentId}/reset-level`)
      if (res.data.ok) toast.success('Student level reset.')
    } catch { toast.error('Failed to reset level.') }
  }

  const formatDate = (d) => {
    if (!d) return 'N/A'
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <Users className="h-7 w-7 text-indigo-600" />
            Student Management
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">View and manage registered students</p>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                  <Users className="h-5 w-5" />
                </div>
                <span className="text-sm text-neutral-500">Total Students</span>
              </div>
              <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats.totalStudents}</p>
            </div>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <span className="text-sm text-neutral-500">New This Week</span>
              </div>
              <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats.newStudentsThisWeek}</p>
            </div>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                  <Brain className="h-5 w-5" />
                </div>
                <span className="text-sm text-neutral-500">Total Quiz Sessions</span>
              </div>
              <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats.totalQuizAttempts}</p>
            </div>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                  <Award className="h-5 w-5" />
                </div>
                <span className="text-sm text-neutral-500">Avg. Live Score</span>
              </div>
              <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats.averageLiveScore}%</p>
            </div>
            {stats.suspendedStudents !== undefined && (
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-xl bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                  <Ban className="h-5 w-5" />
                </div>
                <span className="text-sm text-neutral-500">Suspended</span>
              </div>
              <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats.suspendedStudents}</p>
            </div>
            )}
          </div>
        )}

        {/* Status Filter */}
        <div className="flex items-center gap-2 mb-4">
          {['', 'active', 'suspended'].map(s => (
            <button key={s} onClick={() => { setStatusFilter(s); setPage(1) }} className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${statusFilter === s ? 'bg-indigo-600 text-white' : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-600'}`}>
              {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="flex items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or ID..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button type="submit" className="px-5 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors font-medium text-sm">
            Search
          </button>
        </form>

        {/* Students Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader className="h-8 w-8 text-indigo-600 animate-spin" />
          </div>
        ) : students.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-neutral-800 rounded-2xl shadow border border-neutral-200 dark:border-neutral-700">
            <Users className="h-12 w-12 mx-auto mb-3 text-neutral-300" />
            <p className="text-neutral-500 text-lg">No students found</p>
          </div>
        ) : (
          <>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden mb-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-100 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Student</th>
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Email</th>
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Student ID</th>
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Status</th>
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Joined</th>
                      <th className="text-center px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-700">
                    {students.map((s) => (
                      <tr key={s.studentId} className="hover:bg-neutral-50 dark:hover:bg-neutral-700/30 transition-colors">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-700 dark:text-indigo-400 font-bold text-sm">
                              {s.name?.charAt(0)?.toUpperCase() || '?'}
                            </div>
                            <span className="font-medium text-neutral-900 dark:text-white">{s.name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-neutral-600 dark:text-neutral-300">{s.email}</td>
                        <td className="px-5 py-3 text-neutral-500 dark:text-neutral-400 font-mono text-xs">{s.studentId}</td>
                        <td className="px-5 py-3">
                          {s.isSuspended ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                              <Ban className="h-3 w-3" /> Suspended
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                              <ShieldCheck className="h-3 w-3" /> Active
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-neutral-500 dark:text-neutral-400">{formatDate(s.createdAt || s.registrationDate)}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => viewStudentDetail(s.studentId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 rounded-lg text-xs font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors"
                              title="View details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {s.isSuspended ? (
                              <button
                                onClick={() => handleActivate(s.studentId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg text-xs font-medium hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors"
                                title="Activate"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleSuspend(s.studentId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-lg text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                                title="Suspend"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleResetLevel(s.studentId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 rounded-lg text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                              title="Reset level"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between">
              <p className="text-sm text-neutral-500">Showing {students.length} of {total} students</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm text-neutral-600 dark:text-neutral-400">Page {page} of {totalPages}</span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700 disabled:opacity-40 transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}

        {/* Student Detail Modal Overlay */}
        {selectedStudent && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={closeDetail}>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              {detailLoading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader className="h-8 w-8 text-indigo-600 animate-spin" />
                </div>
              ) : studentDetail ? (
                <div className="p-6">
                  {/* Student Header */}
                  <div className="flex items-center gap-4 mb-6 pb-4 border-b border-neutral-200 dark:border-neutral-700">
                    <div className="w-14 h-14 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-700 dark:text-indigo-400 font-bold text-xl">
                      {studentDetail.student?.name?.charAt(0)?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1">
                      <h2 className="text-xl font-bold text-neutral-900 dark:text-white">{studentDetail.student?.name}</h2>
                      <p className="text-sm text-neutral-500 flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {studentDetail.student?.email}</p>
                      <p className="text-xs text-neutral-400 flex items-center gap-1 mt-0.5"><Calendar className="h-3 w-3" /> Joined {formatDate(studentDetail.student?.createdAt)}</p>
                    </div>
                    <button onClick={closeDetail} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors text-neutral-400">✕</button>
                  </div>

                  {/* Gamification Stats */}
                  {studentDetail.gamification && (
                    <div className="grid grid-cols-4 gap-3 mb-6">
                      <div className="text-center p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl">
                        <p className="text-xl font-bold text-indigo-700 dark:text-indigo-400">{studentDetail.gamification.level}</p>
                        <p className="text-xs text-neutral-500">Level</p>
                      </div>
                      <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-xl">
                        <p className="text-xl font-bold text-green-700 dark:text-green-400">{studentDetail.gamification.xp}</p>
                        <p className="text-xs text-neutral-500">XP</p>
                      </div>
                      <div className="text-center p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl">
                        <p className="text-xl font-bold text-amber-700 dark:text-amber-400">{studentDetail.gamification.badges}</p>
                        <p className="text-xs text-neutral-500">Badges</p>
                      </div>
                      <div className="text-center p-3 bg-orange-50 dark:bg-orange-900/20 rounded-xl">
                        <p className="text-xl font-bold text-orange-700 dark:text-orange-400">{studentDetail.gamification.streak}</p>
                        <p className="text-xs text-neutral-500">Streak</p>
                      </div>
                    </div>
                  )}

                  {/* Quiz Stats */}
                  <div className="mb-6">
                    <h3 className="font-semibold text-neutral-900 dark:text-white mb-3">Quiz Performance</h3>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 bg-neutral-50 dark:bg-neutral-700 rounded-xl text-center">
                        <p className="text-lg font-bold text-neutral-900 dark:text-white">{studentDetail.quizStats.totalQuizzes}</p>
                        <p className="text-xs text-neutral-500">Quizzes Taken</p>
                      </div>
                      <div className="p-3 bg-neutral-50 dark:bg-neutral-700 rounded-xl text-center">
                        <p className="text-lg font-bold text-neutral-900 dark:text-white">{Math.round(studentDetail.quizStats.avgScore || 0)}%</p>
                        <p className="text-xs text-neutral-500">Avg Score</p>
                      </div>
                      <div className="p-3 bg-neutral-50 dark:bg-neutral-700 rounded-xl text-center">
                        <p className="text-lg font-bold text-neutral-900 dark:text-white">
                          {studentDetail.quizStats.totalQuestions > 0
                            ? Math.round((studentDetail.quizStats.totalCorrect / studentDetail.quizStats.totalQuestions) * 100)
                            : 0}%
                        </p>
                        <p className="text-xs text-neutral-500">Accuracy</p>
                      </div>
                    </div>
                  </div>

                  {/* Recent Live Attempts */}
                  {studentDetail.liveAttempts?.length > 0 && (
                    <div className="mb-4">
                      <h3 className="font-semibold text-neutral-900 dark:text-white mb-3">Live Quiz Attempts</h3>
                      <div className="space-y-2">
                        {studentDetail.liveAttempts.slice(0, 5).map((a) => (
                          <div key={a.attemptId} className="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-700 rounded-xl text-sm">
                            <div>
                              <span className="font-medium text-neutral-900 dark:text-white">{a.quizCode}</span>
                              <span className="text-xs text-neutral-400 ml-2">{formatDate(a.submittedAt)}</span>
                            </div>
                            <div className="text-right">
                              <span className={`font-bold ${a.percentage >= 50 ? 'text-green-600' : 'text-red-500'}`}>{Math.round(a.percentage)}%</span>
                              <span className="text-xs text-neutral-400 ml-2">{a.marksObtained}/{a.totalMarks}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    onClick={closeDetail}
                    className="w-full mt-4 py-2.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-xl font-medium hover:bg-neutral-200 dark:hover:bg-neutral-600 transition-colors"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <div className="text-center py-16 text-neutral-500">
                  <p>Could not load student details.</p>
                  <button onClick={closeDetail} className="mt-3 text-indigo-600 font-medium">Close</button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
