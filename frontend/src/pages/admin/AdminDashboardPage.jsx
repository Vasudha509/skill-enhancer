import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import {
  LayoutDashboard, PlusCircle, List, Users, BarChart3, Loader,
  FileText, CheckCircle, Clock, TrendingUp,
  ArrowUpRight, Activity, Calendar, Lock, AlertTriangle
} from 'lucide-react'

export default function AdminDashboardPage() {
  const [quizStats, setQuizStats] = useState(null)
  const [studentStats, setStudentStats] = useState(null)
  const [recentQuizzes, setRecentQuizzes] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAllData()
  }, [])

  const fetchAllData = async () => {
    try {
      const [quizRes, studentRes, quizzesRes] = await Promise.all([
        adminApi.get('/api/admin/quizzes/stats/overview').catch(() => ({ data: { ok: false } })),
        adminApi.get('/api/admin/students/stats').catch(() => ({ data: { ok: false } })),
        adminApi.get('/api/admin/quizzes?limit=5').catch(() => ({ data: { ok: false } })),
      ])
      if (quizRes.data.ok) setQuizStats(quizRes.data.stats)
      if (studentRes.data.ok) setStudentStats(studentRes.data.stats)
      if (quizzesRes.data.ok) setRecentQuizzes(quizzesRes.data.quizzes?.slice(0, 5) || [])
    } catch (err) {
      console.error('Dashboard fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-32">
          <Loader className="h-10 w-10 text-indigo-600 animate-spin" />
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <LayoutDashboard className="h-8 w-8 text-indigo-600" />
            Dashboard
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">Overview of your quiz platform</p>
        </div>

        {/* Top Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard icon={FileText} label="Total Quizzes" value={quizStats?.totalQuizzes || 0} color="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400" />
          <StatCard icon={CheckCircle} label="Active Quizzes" value={quizStats?.activeQuizzes || 0} color="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" />
          <StatCard icon={Calendar} label="Scheduled" value={quizStats?.scheduledQuizzes || 0} color="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" />
          <StatCard icon={Lock} label="Closed" value={quizStats?.closedQuizzes || 0} color="bg-neutral-100 text-neutral-700 dark:bg-neutral-700/30 dark:text-neutral-400" />
        </div>

        {/* Second row stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard icon={Users} label="Total Students" value={studentStats?.totalStudents || 0} color="bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400" trend={studentStats?.newStudentsThisWeek ? `+${studentStats.newStudentsThisWeek} this week` : undefined} />
          <StatCard icon={Activity} label="Live Attempts" value={quizStats?.totalAttempts || studentStats?.totalLiveAttempts || 0} color="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" />
          <StatCard icon={TrendingUp} label="Avg. Score" value={`${quizStats?.averageScore || studentStats?.averageLiveScore || 0}%`} color="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" />
          <StatCard icon={Clock} label="Drafts" value={quizStats?.draftQuizzes || 0} color="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" />
        </div>

        {/* Weakest Topic Alert */}
        {quizStats?.weakestTopic && (
          <div className="mb-8 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-5 flex items-center gap-4">
            <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0" />
            <div>
              <p className="font-semibold text-amber-800 dark:text-amber-300">Weakest Topic: {quizStats.weakestTopic.topic}</p>
              <p className="text-sm text-amber-600 dark:text-amber-400">Average score is only {quizStats.weakestTopic.avgScore}%. Consider adding more practice material.</p>
            </div>
          </div>
        )}

        {/* Topic Performance */}
        {quizStats?.topicPerformance?.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-4">Topic Performance</h2>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700 p-6">
              <div className="space-y-3">
                {quizStats.topicPerformance.map((tp) => (
                  <div key={tp.topic} className="flex items-center gap-4">
                    <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300 w-32 truncate">{tp.topic}</span>
                    <div className="flex-1 bg-neutral-200 dark:bg-neutral-700 rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          tp.avgScore >= 70 ? 'bg-green-500' : tp.avgScore >= 40 ? 'bg-yellow-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${tp.avgScore}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold text-neutral-700 dark:text-neutral-300 w-14 text-right">{tp.avgScore}%</span>
                    <span className="text-xs text-neutral-400 w-20 text-right">{tp.attempts} attempts</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Quick Actions */}
          <div>
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <QuickActionCard to="/admin/quizzes/create" icon={PlusCircle} iconColor="text-indigo-600" title="Create New Quiz" desc="Design a quiz with scheduling, subject tags, and custom questions" />
              <QuickActionCard to="/admin/quizzes" icon={List} iconColor="text-green-600" title="Manage Quizzes" desc="View, edit, activate, close, duplicate, or export quizzes" />
              <QuickActionCard to="/admin/students" icon={Users} iconColor="text-blue-600" title="View Students" desc="Monitor students, suspend/activate accounts, reset levels" />
              <QuickActionCard to="/admin/question-bank" icon={BarChart3} iconColor="text-purple-600" title="Question Bank" desc="Manage reusable questions, bulk import via CSV" />
            </div>
          </div>

          {/* Top & Bottom Students */}
          <div>
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-4">Top Students (Live Quizzes)</h2>
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden mb-4">
              {quizStats?.topStudents?.length > 0 ? (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-700">
                  {quizStats.topStudents.map((s, i) => (
                    <div key={s.studentId} className="flex items-center gap-4 px-5 py-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-gray-100 text-gray-700' : 'bg-orange-50 text-orange-600'
                      }`}>{i + 1}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">{s.name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-green-600">{s.avgScore}%</p>
                        <p className="text-xs text-neutral-400">{s.totalAttempts} attempts</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-neutral-400 text-sm">No data yet</div>
              )}
            </div>

            {quizStats?.bottomStudents?.length > 0 && (
              <>
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-3">Needs Improvement</h2>
                <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden">
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-700">
                    {quizStats.bottomStudents.map((s) => (
                      <div key={s.studentId} className="flex items-center gap-4 px-5 py-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">{s.name}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-red-500">{s.avgScore}%</p>
                          <p className="text-xs text-neutral-400">{s.totalAttempts} attempts</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Recent Quizzes */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">Recent Quizzes</h2>
            <Link to="/admin/quizzes" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1">
              View all <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          {recentQuizzes.length > 0 ? (
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-100 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Title</th>
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Topic</th>
                      <th className="text-left px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Difficulty</th>
                      <th className="text-center px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Status</th>
                      <th className="text-center px-5 py-3 font-semibold text-neutral-600 dark:text-neutral-300">Attempts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-700">
                    {recentQuizzes.map((q) => (
                      <tr key={q.quizCode} className="hover:bg-neutral-50 dark:hover:bg-neutral-700/30 transition-colors">
                        <td className="px-5 py-3 font-medium text-neutral-900 dark:text-white">{q.title}</td>
                        <td className="px-5 py-3 text-neutral-600 dark:text-neutral-300">{q.topic}</td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
                            q.difficulty === 'easy' ? 'bg-green-100 text-green-700' : q.difficulty === 'hard' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                          }`}>{q.difficulty}</span>
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                            q.status === 'active' ? 'bg-green-100 text-green-700' : q.status === 'draft' ? 'bg-yellow-100 text-yellow-700' : q.status === 'scheduled' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
                          }`}>{q.status}</span>
                        </td>
                        <td className="px-5 py-3 text-center font-medium text-neutral-700 dark:text-neutral-300">{q.attemptCount || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700 p-12 text-center">
              <FileText className="h-10 w-10 mx-auto mb-3 text-neutral-300" />
              <p className="text-neutral-500 mb-3">No quizzes created yet</p>
              <Link to="/admin/quizzes/create" className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">
                <PlusCircle className="h-4 w-4" />
                Create Your First Quiz
              </Link>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}

function StatCard({ icon, label, value, color, trend }) {
  const IconEl = icon
  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-5 border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-center gap-3 mb-3">
        <div className={`p-2.5 rounded-xl ${color}`}>
          <IconEl className="h-5 w-5" />
        </div>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">{label}</span>
      </div>
      <p className="text-3xl font-bold text-neutral-900 dark:text-white">{value}</p>
      {trend && <p className="text-xs text-green-600 dark:text-green-400 mt-1 font-medium">{trend}</p>}
    </div>
  )
}

function QuickActionCard({ to, icon, iconColor, title, desc }) {
  const IconEl = icon
  return (
    <Link to={to} className="flex items-center gap-4 bg-white dark:bg-neutral-800 rounded-xl p-4 border border-neutral-200 dark:border-neutral-700 hover:shadow-lg hover:border-indigo-200 dark:hover:border-indigo-700 transition-all group">
      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-700 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-900/20 transition-colors">
        <IconEl className={`h-6 w-6 ${iconColor}`} />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-neutral-900 dark:text-white text-sm">{title}</h3>
        <p className="text-xs text-neutral-400 truncate">{desc}</p>
      </div>
      <ArrowUpRight className="h-4 w-4 text-neutral-300 group-hover:text-indigo-500 transition-colors shrink-0" />
    </Link>
  )
}
