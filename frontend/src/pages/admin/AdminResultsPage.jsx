import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  BarChart3, Loader, Search, Eye, ChevronDown,
  CheckCircle, XCircle, Clock, Users, Award, FileText, Filter
} from 'lucide-react'

export default function AdminResultsPage() {
  const [quizzes, setQuizzes] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedQuiz, setSelectedQuiz] = useState(null)
  const [attempts, setAttempts] = useState([])
  const [attemptsLoading, setAttemptsLoading] = useState(false)
  const [filter, setFilter] = useState('') // search across quizzes

  useEffect(() => {
    fetchQuizzes()
  }, [])

  const fetchQuizzes = async () => {
    try {
      setLoading(true)
      const res = await adminApi.get('/api/admin/quizzes')
      if (res.data.ok) setQuizzes(res.data.quizzes)
    } catch (err) {
      console.error('Error fetching quizzes:', err)
      toast.error('Failed to load quizzes.')
    } finally {
      setLoading(false)
    }
  }

  const viewAttempts = async (quizCode) => {
    setSelectedQuiz(quizCode)
    setAttemptsLoading(true)
    try {
      const res = await adminApi.get(`/api/admin/quizzes/${quizCode}/attempts`)
      if (res.data.ok) setAttempts(res.data.attempts)
    } catch {
      toast.error('Failed to load attempts.')
    } finally {
      setAttemptsLoading(false)
    }
  }

  const closeAttempts = () => {
    setSelectedQuiz(null)
    setAttempts([])
  }

  const formatDate = (d) => {
    if (!d) return 'N/A'
    return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const filteredQuizzes = quizzes.filter(q =>
    q.title.toLowerCase().includes(filter.toLowerCase()) ||
    q.topic.toLowerCase().includes(filter.toLowerCase()) ||
    q.quizCode.toLowerCase().includes(filter.toLowerCase())
  )

  // Compute aggregate stats  
  const totalAttempts = quizzes.reduce((sum, q) => sum + (q.attemptCount || 0), 0)
  const quizzesWithAttempts = quizzes.filter(q => (q.attemptCount || 0) > 0).length

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <BarChart3 className="h-7 w-7 text-indigo-600" />
            Quiz Results & Analytics
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">View student attempt details per quiz</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              <span className="text-sm text-neutral-500">Total Quizzes</span>
            </div>
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">{quizzes.length}</p>
          </div>
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2 mb-2">
              <Users className="h-5 w-5 text-green-600" />
              <span className="text-sm text-neutral-500">Total Attempts</span>
            </div>
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">{totalAttempts}</p>
          </div>
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5 text-blue-600" />
              <span className="text-sm text-neutral-500">Attempted Quizzes</span>
            </div>
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">{quizzesWithAttempts}</p>
          </div>
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2 mb-2">
              <Award className="h-5 w-5 text-amber-600" />
              <span className="text-sm text-neutral-500">Avg. Score</span>
            </div>
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">
              {quizzes.length > 0 ? Math.round(quizzes.reduce((s, q) => s + (q.averageScore || 0), 0) / Math.max(quizzesWithAttempts, 1)) : 0}%
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-md mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search quizzes by title, topic, or code..."
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Quizzes List */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader className="h-8 w-8 text-indigo-600 animate-spin" />
          </div>
        ) : filteredQuizzes.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-neutral-800 rounded-2xl shadow border border-neutral-200 dark:border-neutral-700">
            <FileText className="h-12 w-12 mx-auto mb-3 text-neutral-300" />
            <p className="text-neutral-500 text-lg">No quizzes found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredQuizzes.map((quiz) => (
              <div key={quiz.quizCode} className="bg-white dark:bg-neutral-800 rounded-2xl shadow border border-neutral-200 dark:border-neutral-700 p-5 hover:shadow-lg transition-shadow">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-bold text-neutral-900 dark:text-white truncate">{quiz.title}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        quiz.status === 'active' ? 'bg-green-100 text-green-700' : quiz.status === 'draft' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                      }`}>{quiz.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-neutral-500 dark:text-neutral-400">
                      <span>Topic: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.topic}</strong></span>
                      <span>Difficulty: <strong className="text-neutral-700 dark:text-neutral-200 capitalize">{quiz.difficulty}</strong></span>
                      <span>Questions: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.totalQuestions}</strong></span>
                      <span>Attempts: <strong className="text-neutral-700 dark:text-neutral-200">{quiz.attemptCount || 0}</strong></span>
                    </div>
                    <p className="text-xs text-neutral-400 mt-1">Code: {quiz.quizCode}</p>
                  </div>
                  <button
                    onClick={() => viewAttempts(quiz.quizCode)}
                    disabled={(quiz.attemptCount || 0) === 0}
                    className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    <Eye className="h-4 w-4" />
                    View Attempts ({quiz.attemptCount || 0})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Attempts Modal */}
        {selectedQuiz && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={closeAttempts}>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-white dark:bg-neutral-800 px-6 py-4 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-neutral-900 dark:text-white">Attempts for {selectedQuiz}</h2>
                  <p className="text-sm text-neutral-500">{attempts.length} attempt(s)</p>
                </div>
                <button onClick={closeAttempts} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors text-neutral-400">✕</button>
              </div>

              {attemptsLoading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader className="h-8 w-8 text-indigo-600 animate-spin" />
                </div>
              ) : attempts.length === 0 ? (
                <div className="text-center py-16 text-neutral-500">
                  <p>No attempts yet for this quiz.</p>
                </div>
              ) : (
                <div className="p-6">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="text-center p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl">
                      <p className="text-xl font-bold text-indigo-700 dark:text-indigo-400">
                        {Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length)}%
                      </p>
                      <p className="text-xs text-neutral-500">Avg. Score</p>
                    </div>
                    <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-xl">
                      <p className="text-xl font-bold text-green-700 dark:text-green-400">
                        {Math.round(Math.max(...attempts.map(a => a.percentage)))}%
                      </p>
                      <p className="text-xs text-neutral-500">Highest</p>
                    </div>
                    <div className="text-center p-3 bg-red-50 dark:bg-red-900/20 rounded-xl">
                      <p className="text-xl font-bold text-red-700 dark:text-red-400">
                        {Math.round(Math.min(...attempts.map(a => a.percentage)))}%
                      </p>
                      <p className="text-xs text-neutral-500">Lowest</p>
                    </div>
                  </div>

                  {/* Attempts List */}
                  <div className="space-y-2">
                    {attempts.map((a, i) => (
                      <div key={a.attemptId || i} className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-neutral-700 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-xs font-bold text-indigo-700 dark:text-indigo-400">
                            {i + 1}
                          </div>
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white text-sm">{a.studentId}</p>
                            <p className="text-xs text-neutral-400">{formatDate(a.submittedAt)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`text-lg font-bold ${a.percentage >= 70 ? 'text-green-600' : a.percentage >= 40 ? 'text-amber-600' : 'text-red-500'}`}>
                            {Math.round(a.percentage)}%
                          </p>
                          <p className="text-xs text-neutral-400">
                            {a.marksObtained}/{a.totalMarks} marks · {a.correctCount}/{a.answers?.length || 0} correct
                          </p>
                          {a.timeSpent && (
                            <p className="text-xs text-neutral-400 flex items-center justify-end gap-1">
                              <Clock className="h-3 w-3" />
                              {Math.floor(a.timeSpent / 60)}m {a.timeSpent % 60}s
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
