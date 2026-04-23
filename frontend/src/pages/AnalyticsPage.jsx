import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'
import telemetry from '../services/telemetry'
import {
  TrendingUp,
  TrendingDown,
  Brain,
  Target,
  Award,
  Activity,
  Calendar,
  Clock,
  BookOpen,
  Zap,
  BarChart3,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  ChevronRight,
  Download
} from 'lucide-react'

export default function AnalyticsPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [analytics, setAnalytics] = useState(null)
  const [timeRange, setTimeRange] = useState('week')
  const [refreshing, setRefreshing] = useState(false)
  const [forecast, setForecast] = useState(null)
  const [studentProfile, setStudentProfile] = useState(null)
  const [weakTopics, setWeakTopics] = useState(null)

  useEffect(() => {
    if (user?.studentId) {
      fetchAnalytics()
      telemetry.trackPageView('analytics')
    }
  }, [user, timeRange])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const response = await api.get(
        `/api/analytics/${user.studentId}?range=${timeRange}`
      )

      if (response.data.ok) {
        setAnalytics(response.data)
        setForecast(response.data.forecast || null)
        setStudentProfile(response.data.studentProfile || null)
        setWeakTopics(response.data.mlWeakTopics || null)
      }
    } catch (err) {
      console.error('❌ Error fetching analytics:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleRefresh = () => {
    setRefreshing(true)
    fetchAnalytics()
  }

  const formatRecommendationText = (recommendation) => {
    if (typeof recommendation === 'string') return recommendation

    if (recommendation && typeof recommendation === 'object') {
      const priority = typeof recommendation.priority === 'string' ? recommendation.priority.trim() : ''
      const action = typeof recommendation.action === 'string' ? recommendation.action.trim() : ''
      const message = typeof recommendation.message === 'string' ? recommendation.message.trim() : ''

      if (message && action && priority) return `[${priority.toUpperCase()}] ${action}: ${message}`
      if (message && action) return `${action}: ${message}`
      if (message) return message
      if (action) return action
      if (priority) return `Priority: ${priority}`
    }

    return 'Keep practicing this topic to improve your mastery.'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <div className="relative inline-block mb-4">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-200 dark:border-primary-800 border-t-primary-600"></div>
            <BarChart3 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-primary-600 animate-pulse" />
          </div>
          <p className="text-lg font-medium text-neutral-700 dark:text-neutral-300">
            Loading your analytics...
          </p>
        </div>
      </div>
    )
  }

  const stats = {
    totalQuizzes: analytics?.totalQuizzes || 0,
    avgScore: analytics?.averageScore || 0,
    studyHours: analytics?.studyHours || 0,
    masteredTopics: analytics?.masteredTopics || 0,
    scoreTrend: analytics?.scoreTrend || 0,
    quizTrend: analytics?.quizTrend || 0
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      {/* Floating Background Orbs */}
      <div className="fixed top-20 left-10 w-72 h-72 bg-primary-200/20 dark:bg-primary-900/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="fixed bottom-20 right-10 w-96 h-96 bg-accent-200/20 dark:bg-accent-900/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
              <div className="p-3 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl shadow-lg">
                <BarChart3 className="h-8 w-8 text-white" />
              </div>
              Learning Analytics
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              Track your progress and identify growth opportunities
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Time Range Selector */}
            <div className="flex gap-2 bg-white dark:bg-neutral-800 p-1.5 rounded-xl shadow-lg border border-neutral-200 dark:border-neutral-700">
              {[
                { value: 'week', label: '7D' },
                { value: 'month', label: '30D' },
                { value: 'all', label: 'All' }
              ].map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setTimeRange(value)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                    timeRange === value
                      ? 'bg-gradient-to-r from-primary-500 to-accent-500 text-white shadow-md'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Refresh Button */}
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-3 bg-white dark:bg-neutral-800 rounded-xl shadow-lg border border-neutral-200 dark:border-neutral-700 hover:shadow-xl transition-all disabled:opacity-50"
            >
              <RefreshCw className={`h-5 w-5 text-neutral-600 dark:text-neutral-400 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <MetricCard
            icon={<Brain className="h-7 w-7" />}
            label="Quizzes Taken"
            value={stats.totalQuizzes}
            trend={stats.quizTrend}
            color="blue"
          />
          <MetricCard
            icon={<Target className="h-7 w-7" />}
            label="Average Score"
            value={`${stats.avgScore}%`}
            trend={stats.scoreTrend}
            color="green"
          />
          <MetricCard
            icon={<Clock className="h-7 w-7" />}
            label="Study Hours"
            value={stats.studyHours}
            trend={0}
            color="purple"
          />
          <MetricCard
            icon={<Award className="h-7 w-7" />}
            label="Topics Mastered"
            value={stats.masteredTopics}
            trend={0}
            color="orange"
          />
        </div>

        {/* AI Profile & Forecast */}
        {(studentProfile || forecast) && (
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            {/* Student Profile */}
            {studentProfile && (
              <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
                <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
                  <Brain className="h-6 w-6 text-primary-600" />
                  AI Student Profile
                </h2>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">
                      {studentProfile.persona === 'consistent_learner' ? '🎯' : studentProfile.persona === 'cramming_learner' ? '⚡' : studentProfile.persona === 'explorer' ? '🧭' : studentProfile.persona === 'topic_specialist' ? '🔬' : studentProfile.persona === 'at_risk' ? '⚠️' : studentProfile.persona === 'casual_learner' ? '🌿' : '📊'}
                    </span>
                    <div>
                      <div className="text-lg font-bold text-neutral-900 dark:text-neutral-50 capitalize">
                        {(studentProfile.persona || 'unknown').replace(/_/g, ' ')}
                      </div>
                      <div className="text-sm text-neutral-500 dark:text-neutral-400">Learning Persona</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className={`p-3 rounded-xl border-2 ${
                      studentProfile.engagementState === 'highly_engaged' ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' :
                      studentProfile.engagementState === 'active' ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' :
                      studentProfile.engagementState === 'declining' ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800' :
                      'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                    }`}>
                      <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">Engagement</div>
                      <div className="text-sm font-bold text-neutral-900 dark:text-neutral-50 capitalize">
                        {(studentProfile.engagementState || 'unknown').replace(/_/g, ' ')}
                      </div>
                    </div>
                    <div className={`p-3 rounded-xl border-2 ${
                      (studentProfile.riskScore || 0) < 25 ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' :
                      (studentProfile.riskScore || 0) < 50 ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800' :
                      'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                    }`}>
                      <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">Risk Score</div>
                      <div className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
                        {Math.round(studentProfile.riskScore || 0)}%
                      </div>
                    </div>
                  </div>
                  {studentProfile.strongTopics?.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2">Strong Topics</div>
                      <div className="flex flex-wrap gap-1.5">
                        {studentProfile.strongTopics.slice(0, 4).map((t, i) => (
                          <span key={i} className="px-2.5 py-1 text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-lg">{t}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Performance Forecast */}
            {forecast && (
              <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
                <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
                  <TrendingUp className="h-6 w-6 text-primary-600" />
                  AI Performance Forecast
                </h2>
                <div className="space-y-4">
                  {forecast.trend && (
                    <div className={`flex items-center gap-3 p-3 rounded-xl ${
                      forecast.trend === 'improving' ? 'bg-green-50 dark:bg-green-900/20' :
                      forecast.trend === 'declining' ? 'bg-red-50 dark:bg-red-900/20' :
                      'bg-neutral-50 dark:bg-neutral-700'
                    }`}>
                      {forecast.trend === 'improving' ? <TrendingUp className="h-5 w-5 text-green-600" /> :
                       forecast.trend === 'declining' ? <TrendingDown className="h-5 w-5 text-red-600" /> :
                       <Activity className="h-5 w-5 text-neutral-500" />}
                      <span className="text-sm font-bold text-neutral-900 dark:text-neutral-50 capitalize">
                        {forecast.trend} trend
                      </span>
                    </div>
                  )}
                  {typeof forecast.momentum === 'number' && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Momentum</span>
                        <span className={`text-sm font-bold ${
                          forecast.momentum > 0 ? 'text-green-600 dark:text-green-400' :
                          forecast.momentum < 0 ? 'text-red-600 dark:text-red-400' :
                          'text-neutral-600 dark:text-neutral-400'
                        }`}>{forecast.momentum > 0 ? '+' : ''}{Math.round(forecast.momentum)}</span>
                      </div>
                      <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            forecast.momentum >= 0 ? 'bg-gradient-to-r from-green-500 to-emerald-500' : 'bg-gradient-to-r from-red-500 to-orange-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.abs(forecast.momentum))}%`, marginLeft: forecast.momentum < 0 ? 'auto' : undefined }}
                        />
                      </div>
                    </div>
                  )}
                  {forecast.predictions?.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2">Next Sessions Predicted</div>
                      <div className="flex gap-2">
                        {forecast.predictions.slice(0, 5).map((p, i) => (
                          <div key={i} className="flex-1 text-center p-2 bg-primary-50 dark:bg-primary-900/20 rounded-lg border border-primary-200 dark:border-primary-800">
                            <div className="text-xs text-neutral-500 dark:text-neutral-400">#{i + 1}</div>
                            <div className="text-sm font-bold text-primary-700 dark:text-primary-300">{Math.round(p.predicted || p)}%</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {forecast.predictedLevelUp && (
                    <div className="p-3 bg-accent-50 dark:bg-accent-900/20 rounded-xl border border-accent-200 dark:border-accent-800">
                      <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Predicted Level Up</div>
                      <div className="text-sm font-bold text-accent-700 dark:text-accent-300">{forecast.predictedLevelUp}</div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Performance Overview */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          {/* Performance Score Card */}
          <div className="md:col-span-2 bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
              <Activity className="h-6 w-6 text-primary-600" />
              Performance Trend
            </h2>
            <PerformanceChart data={analytics?.performanceData || []} />
          </div>

          {/* Score Distribution */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
              <BarChart3 className="h-6 w-6 text-primary-600" />
              Score Distribution
            </h2>
            <ScoreDistribution avgScore={stats.avgScore} />
          </div>
        </div>

        {/* Topic Performance */}
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 mb-8 border border-neutral-200 dark:border-neutral-700">
          <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary-600" />
            Topic Mastery
          </h2>
          <TopicMastery topics={analytics?.topics || []} />
        </div>

        {/* ML Weak Topics */}
        {weakTopics && weakTopics.length > 0 && (
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 mb-8 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
              AI-Detected Weak Areas
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {weakTopics.slice(0, 6).map((wt, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border-2 ${
                    wt.severity === 'critical' ? 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800' :
                    wt.severity === 'moderate' ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800' :
                    'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-sm">{wt.topic}</h3>
                    <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${
                      wt.severity === 'critical' ? 'bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-200' :
                      wt.severity === 'moderate' ? 'bg-yellow-200 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200' :
                      'bg-blue-200 dark:bg-blue-800 text-blue-800 dark:text-blue-200'
                    }`}>
                      {wt.severity}
                    </span>
                  </div>
                  {wt.signals && wt.signals.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {wt.signals.slice(0, 3).map((sig, si) => (
                        <span key={si} className="text-[10px] px-1.5 py-0.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 rounded">
                          {sig}
                        </span>
                      ))}
                    </div>
                  )}
                  {wt.recommendations && wt.recommendations.length > 0 && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      💡 {formatRecommendationText(wt.recommendations[0])}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Study Activity & Insights */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Activity Heatmap */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
              <Calendar className="h-6 w-6 text-primary-600" />
              Study Activity
            </h2>
            <ActivityHeatmap data={analytics?.activityData || []} />
          </div>

          {/* Quick Insights */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary-600" />
              Quick Insights
            </h2>
            <QuickInsights insights={analytics?.insights || []} stats={stats} />
          </div>
        </div>

        {/* Topic Distribution */}
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 mb-8 border border-neutral-200 dark:border-neutral-700">
          <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
            <Zap className="h-6 w-6 text-primary-600" />
            Topic Focus Areas
          </h2>
          <TopicDistribution data={analytics?.topicData || []} />
        </div>

        {/* Export Button */}
        <div className="text-center">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all"
          >
            <Download className="h-5 w-5" />
            Export Report
          </button>
        </div>
      </div>
    </div>
  )
}

// Metric Card Component
function MetricCard({ icon, label, value, trend, color }) {
  const colors = {
    blue: 'from-blue-500 to-cyan-500',
    green: 'from-green-500 to-emerald-500',
    purple: 'from-purple-500 to-pink-500',
    orange: 'from-orange-500 to-amber-500'
  }

  const getTrendIcon = () => {
    if (trend > 0) return <TrendingUp className="h-4 w-4" />
    if (trend < 0) return <TrendingDown className="h-4 w-4" />
    return null
  }

  return (
    <div className="group relative">
      <div className={`absolute inset-0 bg-gradient-to-br ${colors[color]} rounded-2xl blur-lg opacity-50 group-hover:opacity-75 transition-opacity`}></div>
      <div className={`relative bg-gradient-to-br ${colors[color]} rounded-2xl p-6 text-white shadow-xl transform transition-transform hover:scale-105`}>
        <div className="flex items-center justify-between mb-4">
          <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
            {icon}
          </div>
          {trend !== 0 && (
            <div className={`flex items-center gap-1 px-2 py-1 rounded-lg ${
              trend > 0 ? 'bg-green-500/30' : 'bg-red-500/30'
            }`}>
              {getTrendIcon()}
              <span className="text-sm font-bold">{Math.abs(trend)}%</span>
            </div>
          )}
        </div>
        <div className="text-4xl font-bold mb-2">{value}</div>
        <div className="text-sm opacity-90 font-medium">{label}</div>
      </div>
    </div>
  )
}

// Performance Chart Component
function PerformanceChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="text-center py-16">
        <Activity className="h-16 w-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
        <p className="text-neutral-600 dark:text-neutral-400 font-medium">
          No performance data yet
        </p>
        <p className="text-sm text-neutral-500 dark:text-neutral-500">
          Take some quizzes to see your progress
        </p>
      </div>
    )
  }

  const maxScore = 100

  return (
    <div className="space-y-6">
      {data.slice(-7).map((item, idx) => (
        <div key={idx} className="group">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-xs font-bold text-primary-600 dark:text-primary-400">
                {idx + 1}
              </div>
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                {item.date}
              </span>
            </div>
            <span className={`text-lg font-bold ${
              item.score >= 80 ? 'text-green-600 dark:text-green-400' :
              item.score >= 60 ? 'text-yellow-600 dark:text-yellow-400' :
              'text-red-600 dark:text-red-400'
            }`}>
              {item.score}%
            </span>
          </div>
          <div className="relative w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 group-hover:shadow-lg ${
                item.score >= 80 ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
                item.score >= 60 ? 'bg-gradient-to-r from-yellow-500 to-amber-500' :
                'bg-gradient-to-r from-red-500 to-orange-500'
              }`}
              style={{ width: `${(item.score / maxScore) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// Score Distribution Component
function ScoreDistribution({ avgScore }) {
  const ranges = [
    { label: '90-100%', min: 90, color: 'from-green-500 to-emerald-500', icon: '🌟' },
    { label: '75-89%', min: 75, color: 'from-blue-500 to-cyan-500', icon: '👍' },
    { label: '60-74%', min: 60, color: 'from-yellow-500 to-amber-500', icon: '📈' },
    { label: '0-59%', min: 0, color: 'from-red-500 to-orange-500', icon: '💪' }
  ]

  const currentRange = ranges.find(r => avgScore >= r.min && avgScore < (r.min + (r.min === 0 ? 60 : r.min === 60 ? 15 : r.min === 75 ? 15 : 11)))

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 rounded-xl border-2 border-primary-200 dark:border-primary-800">
          <span className="text-4xl">{currentRange?.icon || '📊'}</span>
          <div>
            <div className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
              {avgScore}%
            </div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400">
              Your Average
            </div>
          </div>
        </div>
      </div>

      {ranges.map((range, idx) => (
        <div key={idx} className="group">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">{range.icon}</span>
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                {range.label}
              </span>
            </div>
            {avgScore >= range.min && avgScore < (range.min + (idx === 0 ? 11 : idx === 1 ? 15 : idx === 2 ? 15 : 60)) && (
              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
            )}
          </div>
          <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${range.color} ${
                avgScore >= range.min && avgScore < (range.min + (idx === 0 ? 11 : idx === 1 ? 15 : idx === 2 ? 15 : 60)) ? 'shadow-lg' : 'opacity-30'
              } transition-all duration-500`}
              style={{ 
                width: avgScore >= range.min && avgScore < (range.min + (idx === 0 ? 11 : idx === 1 ? 15 : idx === 2 ? 15 : 60)) 
                  ? '100%' 
                  : '0%' 
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// Topic Mastery Component
function TopicMastery({ topics }) {
  if (!topics || topics.length === 0) {
    return (
      <div className="text-center py-16">
        <BookOpen className="h-16 w-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
        <p className="text-neutral-600 dark:text-neutral-400 font-medium">
          No topics tracked yet
        </p>
        <p className="text-sm text-neutral-500 dark:text-neutral-500">
          Complete quizzes to see topic breakdown
        </p>
      </div>
    )
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {topics.slice(0, 6).map((topic, idx) => (
        <div
          key={idx}
          className="group relative bg-gradient-to-br from-neutral-50 to-neutral-100 dark:from-neutral-700 dark:to-neutral-800 rounded-xl p-5 border-2 border-neutral-200 dark:border-neutral-700 hover:shadow-lg transition-all hover:scale-[1.02]"
        >
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-1 line-clamp-1">
                {topic.name}
              </h3>
              <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                <Activity className="h-3 w-3" />
                <span>{topic.attempts} attempts</span>
              </div>
            </div>
            <div className="flex-shrink-0">
              {topic.mastery >= 80 ? (
                <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
              ) : topic.mastery >= 60 ? (
                <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                </div>
              ) : (
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                  <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mb-2">
            <div className="w-full bg-neutral-200 dark:bg-neutral-600 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  topic.mastery >= 80 ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
                  topic.mastery >= 60 ? 'bg-gradient-to-r from-yellow-500 to-amber-500' :
                  'bg-gradient-to-r from-red-500 to-orange-500'
                }`}
                style={{ width: `${topic.mastery}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-600 dark:text-neutral-400">
              Mastery Level
            </span>
            <span className={`text-lg font-bold ${
              topic.mastery >= 80 ? 'text-green-600 dark:text-green-400' :
              topic.mastery >= 60 ? 'text-yellow-600 dark:text-yellow-400' :
              'text-red-600 dark:text-red-400'
            }`}>
              {topic.mastery}%
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

// Activity Heatmap Component
function ActivityHeatmap({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="text-center py-16">
        <Calendar className="h-16 w-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
        <p className="text-neutral-600 dark:text-neutral-400 font-medium">
          No activity yet
        </p>
      </div>
    )
  }

  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  
  return (
    <div>
      <div className="grid grid-cols-7 gap-2 mb-3">
        {days.map((day, idx) => (
          <div key={idx} className="text-center text-xs font-bold text-neutral-500 dark:text-neutral-400">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {data.slice(-28).map((activity, idx) => (
          <div
            key={idx}
            className={`aspect-square rounded-lg transition-all hover:scale-110 cursor-pointer ${
              activity.count === 0 ? 'bg-neutral-100 dark:bg-neutral-800' :
              activity.count <= 2 ? 'bg-green-200 dark:bg-green-900/40' :
              activity.count <= 4 ? 'bg-green-400 dark:bg-green-700/60' :
              'bg-green-600 dark:bg-green-500'
            }`}
            title={`${activity.date}: ${activity.count} activities`}
          />
        ))}
      </div>
      <div className="flex items-center justify-end gap-2 mt-4 text-xs text-neutral-600 dark:text-neutral-400">
        <span>Less</span>
        <div className="flex gap-1">
          <div className="w-4 h-4 bg-neutral-100 dark:bg-neutral-800 rounded" />
          <div className="w-4 h-4 bg-green-200 dark:bg-green-900/40 rounded" />
          <div className="w-4 h-4 bg-green-400 dark:bg-green-700/60 rounded" />
          <div className="w-4 h-4 bg-green-600 dark:bg-green-500 rounded" />
        </div>
        <span>More</span>
      </div>
    </div>
  )
}

// Quick Insights Component
function QuickInsights({ insights, stats }) {
  const formatInsightText = (insight, fallbackText) => {
    if (typeof insight === 'string') return insight

    if (insight && typeof insight === 'object') {
      const priority = typeof insight.priority === 'string' ? insight.priority.trim() : ''
      const action = typeof insight.action === 'string' ? insight.action.trim() : ''
      const message = typeof insight.message === 'string' ? insight.message.trim() : ''

      if (message && action && priority) {
        return `[${priority.toUpperCase()}] ${action}: ${message}`
      }

      if (message && action) {
        return `${action}: ${message}`
      }

      if (message) return message
      if (action) return action

      if (priority) {
        return `Priority: ${priority}`
      }
    }

    return fallbackText
  }

  const defaultInsights = [
    {
      icon: <TrendingUp className="h-5 w-5" />,
      text: `You've completed ${stats.totalQuizzes} quizzes. Keep the momentum going!`,
      color: 'from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20',
      borderColor: 'border-blue-200 dark:border-blue-800'
    },
    {
      icon: <Target className="h-5 w-5" />,
      text: stats.avgScore >= 80 
        ? 'Excellent performance! You\'re mastering the material.' 
        : stats.avgScore >= 60
        ? 'Good progress! Focus on improving weaker areas.'
        : 'Practice more to improve your scores.',
      color: 'from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20',
      borderColor: 'border-green-200 dark:border-green-800'
    },
    {
      icon: <Award className="h-5 w-5" />,
      text: `${stats.masteredTopics} topics mastered. ${stats.masteredTopics > 0 ? 'Great job!' : 'Start mastering topics today!'}`,
      color: 'from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20',
      borderColor: 'border-purple-200 dark:border-purple-800'
    }
  ]

  const displayInsights = insights && insights.length > 0
    ? insights.slice(0, 3).map((item, idx) => ({
        ...defaultInsights[idx],
        text: formatInsightText(item, defaultInsights[idx].text)
      }))
    : defaultInsights

  return (
    <div className="space-y-4">
      {displayInsights.map((insight, idx) => (
        <div
          key={idx}
          className={`group bg-gradient-to-br ${insight.color} border-2 ${insight.borderColor} rounded-xl p-4 hover:shadow-md transition-all`}
        >
          <div className="flex items-start gap-3">
            <div className="p-2 bg-white/50 dark:bg-neutral-800/50 rounded-lg">
              {insight.icon}
            </div>
            <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed flex-1">
              {insight.text}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

// Topic Distribution Component
function TopicDistribution({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="text-center py-16">
        <Zap className="h-16 w-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
        <p className="text-neutral-600 dark:text-neutral-400 font-medium">
          No topic data available
        </p>
      </div>
    )
  }

  const total = data.reduce((sum, item) => sum + item.count, 0)

  return (
    <div className="space-y-4">
      {data.slice(0, 5).map((item, idx) => {
        const percentage = Math.round((item.count / total) * 100)
        
        return (
          <div key={idx} className="group">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-xs font-bold text-primary-600 dark:text-primary-400">
                  {idx + 1}
                </div>
                <span className="font-medium text-neutral-900 dark:text-neutral-50 truncate">
                  {item.topic}
                </span>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                <span className="text-sm text-neutral-600 dark:text-neutral-400">
                  {item.count} quiz{item.count !== 1 ? 'zes' : ''}
                </span>
                <span className="text-lg font-bold text-primary-600 dark:text-primary-400 min-w-[3rem] text-right">
                  {percentage}%
                </span>
              </div>
            </div>
            <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-3 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary-500 to-accent-500 transition-all duration-700 group-hover:shadow-lg"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}