import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Brain,
  Target,
  Clock,
  Zap,
  Award,
  BarChart3,
  LineChart,
  PieChart,
  Calendar,
  Sparkles,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Activity,
  TrendingUpIcon,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react'

export default function AdvancedAnalyticsPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [timeframe, setTimeframe] = useState('30')
  const [analytics, setAnalytics] = useState(null)
  const [insights, setInsights] = useState(null)
  const [trends, setTrends] = useState([])
  const [topicPerformance, setTopicPerformance] = useState([])
  const [expandedSections, setExpandedSections] = useState({
    insights: true,
    trends: true,
    topics: true
  })

  useEffect(() => {
    if (user?.studentId) {
      fetchAnalytics()
    }
  }, [user, timeframe])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const [comprehensiveRes, trendsRes, topicsRes] = await Promise.all([
        api.get(`/api/performance-analytics/comprehensive/${user.studentId}?timeframe=${timeframe}`),
        api.get(`/api/performance-analytics/trends/${user.studentId}?period=weekly`),
        api.get(`/api/performance-analytics/topics/${user.studentId}`)
      ])

      setAnalytics(comprehensiveRes.data.analytics)
      setTrends(trendsRes.data.trends)
      setTopicPerformance(topicsRes.data.topicPerformance)
    } catch (err) {
      console.error('❌ Error fetching analytics:', err)
    } finally {
      setLoading(false)
    }
  }

  const generateAIInsights = async () => {
    if (!analytics) return

    try {
      setInsightsLoading(true)
      const response = await api.post('/api/performance-analytics/ai-insights', {
        studentId: user.studentId,
        analyticsData: analytics
      })

      setInsights(response.data.insights)
    } catch (err) {
      console.error('❌ Error generating insights:', err)
    } finally {
      setInsightsLoading(false)
    }
  }

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }))
  }

  const formatInsightText = (value, fallback = 'No insight available.') => {
    if (typeof value === 'string') {
      const text = value.trim()
      return text || fallback
    }

    if (typeof value === 'number') return String(value)

    if (Array.isArray(value)) {
      const joined = value
        .map(item => formatInsightText(item, ''))
        .filter(Boolean)
        .join(' ')

      return joined || fallback
    }

    if (value && typeof value === 'object') {
      const priority = typeof value.priority === 'string' ? value.priority.trim() : ''
      const action = typeof value.action === 'string' ? value.action.trim() : ''
      const message = typeof value.message === 'string' ? value.message.trim() : ''

      if (message && action && priority) return `[${priority.toUpperCase()}] ${action}: ${message}`
      if (message && action) return `${action}: ${message}`
      if (message) return message
      if (action) return action
      if (priority) return `Priority: ${priority}`

      const textLike = ['text', 'title', 'description', 'summary']
        .map(key => (typeof value[key] === 'string' ? value[key].trim() : ''))
        .find(Boolean)

      if (textLike) return textLike
    }

    return fallback
  }

  const formatInsightList = (items) => {
    if (!Array.isArray(items)) return []

    return items
      .map(item => formatInsightText(item, ''))
      .filter(Boolean)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        {/* Floating Orbs */}
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary-200/30 dark:bg-primary-900/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent-200/30 dark:bg-accent-900/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        
        <div className="text-center relative z-10">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-200 dark:border-primary-800 border-t-primary-600 dark:border-t-primary-400 mx-auto mb-4"></div>
            <Activity className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-primary-600 dark:text-primary-400 animate-pulse" />
          </div>
          <p className="text-lg font-medium text-neutral-700 dark:text-neutral-300">Loading advanced analytics...</p>
          <p className="text-sm text-neutral-500 dark:text-neutral-500 mt-2">Analyzing your performance data</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800">
      {/* Floating Orbs Background */}
      <div className="fixed top-20 left-10 w-72 h-72 bg-primary-200/20 dark:bg-primary-900/10 rounded-full blur-3xl animate-pulse pointer-events-none"></div>
      <div className="fixed bottom-20 right-10 w-96 h-96 bg-accent-200/20 dark:bg-accent-900/10 rounded-full blur-3xl animate-pulse pointer-events-none" style={{ animationDelay: '1s' }}></div>
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-200/10 dark:bg-purple-900/5 rounded-full blur-3xl animate-pulse pointer-events-none" style={{ animationDelay: '2s' }}></div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 pb-24 md:pb-10">
        
        {/* Header Section */}
        <div className="mb-8 md:mb-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="p-3 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 shadow-lg">
                  <BarChart3 className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50">
                    Advanced Analytics
                  </h1>
                </div>
              </div>
              <p className="text-base md:text-lg text-neutral-600 dark:text-neutral-400 ml-16">
                Deep insights into your learning performance
              </p>
            </div>

            {/* Timeframe Selector */}
            <div className="flex gap-2 bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm p-1.5 rounded-xl shadow-lg border border-neutral-200/50 dark:border-neutral-700/50">
              {['7', '30', '90'].map(days => (
                <button
                  key={days}
                  onClick={() => setTimeframe(days)}
                  className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                    timeframe === days
                      ? 'bg-gradient-to-r from-primary-500 to-accent-500 text-white shadow-md scale-105'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700/50'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-10">
          <MetricCard
            icon={<Brain className="h-6 w-6 md:h-7 md:w-7" />}
            label="Total Quizzes"
            value={analytics?.totalQuizzes || 0}
            gradient="from-blue-500 via-blue-600 to-cyan-500"
            iconBg="bg-blue-500/20"
          />
          <MetricCard
            icon={<Target className="h-6 w-6 md:h-7 md:w-7" />}
            label="Avg Score"
            value={`${analytics?.avgScore || 0}%`}
            gradient="from-green-500 via-emerald-600 to-teal-500"
            iconBg="bg-green-500/20"
          />
          <MetricCard
            icon={<Clock className="h-6 w-6 md:h-7 md:w-7" />}
            label="Study Time"
            value={`${analytics?.totalStudyTime || 0}h`}
            gradient="from-purple-500 via-violet-600 to-pink-500"
            iconBg="bg-purple-500/20"
          />
          <MetricCard
            icon={<Zap className="h-6 w-6 md:h-7 md:w-7" />}
            label="Learning Velocity"
            value={`${analytics?.learningVelocity || 0}/wk`}
            gradient="from-orange-500 via-amber-600 to-red-500"
            iconBg="bg-orange-500/20"
          />
        </div>

        {/* AI Insights Section */}
        <CollapsibleSection
          title="AI-Powered Insights"
          icon={<Sparkles className="h-6 w-6 text-primary-600 dark:text-primary-400" />}
          isExpanded={expandedSections.insights}
          onToggle={() => toggleSection('insights')}
        >
          {!insights ? (
            <div className="text-center py-12">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                <div className="relative p-6 bg-gradient-to-br from-primary-500 to-accent-500 rounded-2xl shadow-xl">
                  <Sparkles className="h-12 w-12 text-white" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-3">
                Get AI-Powered Insights
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 mb-6 max-w-md mx-auto">
                Let AI analyze your performance and provide personalized recommendations
              </p>
              <button
                onClick={generateAIInsights}
                disabled={insightsLoading}
                className="group bg-gradient-to-r from-primary-500 to-accent-500 text-white px-8 py-4 rounded-xl hover:shadow-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-3 transition-all duration-200 hover:scale-105"
              >
                {insightsLoading ? (
                  <>
                    <RefreshCw className="h-5 w-5 animate-spin" />
                    Generating Insights...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5 group-hover:rotate-12 transition-transform" />
                    Generate AI Insights
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary */}
              <InsightCard
                title="Performance Summary"
                icon={<BarChart3 className="h-5 w-5" />}
                content={formatInsightText(insights.summary)}
                gradient="from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20"
                borderColor="border-blue-200 dark:border-blue-800"
              />

              {/* Strengths & Improvements */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="relative group">
                  <div className="absolute inset-0 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-2xl blur-xl group-hover:blur-2xl transition-all"></div>
                  <div className="relative bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6 backdrop-blur-sm">
                    <h4 className="font-bold text-green-900 dark:text-green-300 mb-4 flex items-center gap-2 text-lg">
                      <TrendingUp className="h-6 w-6" />
                      Key Strengths
                    </h4>
                    <ul className="space-y-3">
                      {formatInsightList(insights.strengths).map((strength, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-green-800 dark:text-green-300">
                          <div className="p-1.5 bg-green-500 rounded-full mt-0.5">
                            <Award className="h-3.5 w-3.5 text-white" />
                          </div>
                          <span className="flex-1">{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="relative group">
                  <div className="absolute inset-0 bg-gradient-to-br from-orange-500/20 to-amber-500/20 rounded-2xl blur-xl group-hover:blur-2xl transition-all"></div>
                  <div className="relative bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20 border-2 border-orange-200 dark:border-orange-800 rounded-2xl p-6 backdrop-blur-sm">
                    <h4 className="font-bold text-orange-900 dark:text-orange-300 mb-4 flex items-center gap-2 text-lg">
                      <Target className="h-6 w-6" />
                      Areas for Improvement
                    </h4>
                    <ul className="space-y-3">
                      {formatInsightList(insights.improvements).map((improvement, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-orange-800 dark:text-orange-300">
                          <div className="p-1.5 bg-orange-500 rounded-full mt-0.5">
                            <TrendingUp className="h-3.5 w-3.5 text-white" />
                          </div>
                          <span className="flex-1">{improvement}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Learning Patterns */}
              <InsightCard
                title="Learning Patterns Analysis"
                icon={<LineChart className="h-5 w-5" />}
                content={formatInsightText(insights.patterns)}
                gradient="from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20"
                borderColor="border-purple-200 dark:border-purple-800"
              />

              {/* Predictions */}
              <InsightCard
                title="Predictive Insights"
                icon={<TrendingUpIcon className="h-5 w-5" />}
                content={formatInsightText(insights.predictions)}
                gradient="from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20"
                borderColor="border-indigo-200 dark:border-indigo-800"
              />

              {/* Recommendations */}
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-500/20 to-accent-500/20 rounded-2xl blur-xl group-hover:blur-2xl transition-all"></div>
                <div className="relative bg-gradient-to-br from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 border-2 border-primary-200 dark:border-primary-800 rounded-2xl p-8 backdrop-blur-sm">
                  <h4 className="font-bold text-primary-900 dark:text-primary-300 mb-6 flex items-center gap-3 text-xl">
                    <Sparkles className="h-7 w-7" />
                    Personalized Recommendations
                  </h4>
                  <div className="space-y-4">
                    {formatInsightList(insights.recommendations).map((rec, idx) => (
                      <div key={idx} className="group/item flex items-start gap-4 bg-white/80 dark:bg-neutral-800/80 p-5 rounded-xl hover:shadow-lg transition-all duration-200 border border-neutral-200/50 dark:border-neutral-700/50 hover:scale-[1.02]">
                        <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 text-white rounded-xl flex items-center justify-center font-bold text-lg shadow-md">
                          {idx + 1}
                        </div>
                        <p className="text-neutral-900 dark:text-neutral-100 flex-1 leading-relaxed">{rec}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Motivation */}
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-accent-500 rounded-2xl blur-xl opacity-50 group-hover:opacity-70 transition-opacity"></div>
                <div className="relative bg-gradient-to-r from-primary-500 via-purple-500 to-accent-500 rounded-2xl p-8 text-white text-center shadow-2xl">
                  <Zap className="h-14 w-14 mx-auto mb-4 animate-pulse" />
                  <p className="text-xl md:text-2xl font-bold leading-relaxed">{formatInsightText(insights.motivation, 'Keep going. Consistent effort leads to strong results.')}</p>
                </div>
              </div>

              {/* Regenerate Button */}
              <div className="text-center pt-4">
                <button
                  onClick={generateAIInsights}
                  disabled={insightsLoading}
                  className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-semibold text-sm inline-flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${insightsLoading ? 'animate-spin' : ''}`} />
                  Regenerate Insights
                </button>
              </div>
            </div>
          )}
        </CollapsibleSection>

        {/* Performance Trends */}
        <CollapsibleSection
          title="Performance Trends"
          icon={<LineChart className="h-6 w-6 text-primary-600 dark:text-primary-400" />}
          isExpanded={expandedSections.trends}
          onToggle={() => toggleSection('trends')}
        >
          {trends.length === 0 ? (
            <div className="text-center py-12">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-neutral-200 dark:bg-neutral-700 rounded-full blur-xl opacity-30"></div>
                <Calendar className="relative h-20 w-20 text-neutral-400 dark:text-neutral-600 mx-auto" />
              </div>
              <p className="text-lg text-neutral-600 dark:text-neutral-400">
                Not enough data to show trends. Keep taking quizzes!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {trends.map((trend, idx) => (
                <TrendCard key={idx} trend={trend} />
              ))}
            </div>
          )}
        </CollapsibleSection>

        {/* Topic Performance */}
        <CollapsibleSection
          title="Topic Performance Breakdown"
          icon={<PieChart className="h-6 w-6 text-primary-600 dark:text-primary-400" />}
          isExpanded={expandedSections.topics}
          onToggle={() => toggleSection('topics')}
        >
          {topicPerformance.length === 0 ? (
            <div className="text-center py-12">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-neutral-200 dark:bg-neutral-700 rounded-full blur-xl opacity-30"></div>
                <Brain className="relative h-20 w-20 text-neutral-400 dark:text-neutral-600 mx-auto" />
              </div>
              <p className="text-lg text-neutral-600 dark:text-neutral-400">
                No topic data available yet
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topicPerformance.map((topic, idx) => (
                <TopicCard key={idx} topic={topic} />
              ))}
            </div>
          )}
        </CollapsibleSection>
      </div>
    </div>
  )
}

// Enhanced Metric Card Component
function MetricCard({ icon, label, value, gradient, iconBg }) {
  return (
    <div className="group relative">
      <div className={`absolute inset-0 bg-gradient-to-br ${gradient} rounded-2xl blur-xl opacity-50 group-hover:opacity-70 transition-opacity`}></div>
      <div className={`relative bg-gradient-to-br ${gradient} rounded-2xl shadow-xl p-6 text-white transform transition-all duration-200 hover:scale-105`}>
        <div className={`inline-flex p-3 ${iconBg} rounded-xl mb-3`}>
          {icon}
        </div>
        <div className="text-3xl md:text-4xl font-bold mb-2">{value}</div>
        <div className="text-sm opacity-90 font-medium">{label}</div>
      </div>
    </div>
  )
}

// Enhanced Collapsible Section Component
function CollapsibleSection({ title, icon, isExpanded, onToggle, children }) {
  return (
    <div className="bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm rounded-2xl shadow-xl mb-8 overflow-hidden border border-neutral-200/50 dark:border-neutral-700/50">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-6 hover:bg-neutral-50/50 dark:hover:bg-neutral-700/50 transition-all duration-200 group"
      >
        <div className="flex items-center gap-4">
          <div className="p-2 rounded-xl bg-primary-100 dark:bg-primary-900/30 group-hover:scale-110 transition-transform">
            {icon}
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-neutral-900 dark:text-neutral-50">
            {title}
          </h2>
        </div>
        <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-700 group-hover:scale-110 transition-transform">
          {isExpanded ? (
            <ChevronUp className="h-5 w-5 text-neutral-600 dark:text-neutral-400" />
          ) : (
            <ChevronDown className="h-5 w-5 text-neutral-600 dark:text-neutral-400" />
          )}
        </div>
      </button>
      {isExpanded && (
        <div className="p-6 border-t border-neutral-200/50 dark:border-neutral-700/50 animate-fadeIn">
          {children}
        </div>
      )}
    </div>
  )
}

// Enhanced Insight Card Component
function InsightCard({ title, icon, content, gradient, borderColor }) {
  return (
    <div className="relative group">
      <div className={`absolute inset-0 bg-gradient-to-br ${gradient} rounded-2xl blur-xl opacity-50 group-hover:opacity-70 transition-opacity`}></div>
      <div className={`relative bg-gradient-to-br ${gradient} border-2 ${borderColor} rounded-2xl p-6 backdrop-blur-sm`}>
        <h4 className="font-bold text-neutral-900 dark:text-neutral-100 mb-4 flex items-center gap-3 text-lg">
          <div className="p-2 bg-white/50 dark:bg-neutral-800/50 rounded-lg">
            {icon}
          </div>
          {title}
        </h4>
        <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed text-base">{content}</p>
      </div>
    </div>
  )
}

// Enhanced Trend Card Component
function TrendCard({ trend }) {
  return (
    <div className="group relative">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-100 to-neutral-200 dark:from-neutral-700 dark:to-neutral-800 rounded-xl blur-md opacity-50 group-hover:opacity-70 transition-opacity"></div>
      <div className="relative bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm rounded-xl p-5 flex items-center justify-between border border-neutral-200/50 dark:border-neutral-700/50 hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
            <div className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
              {new Date(trend.period).toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric',
                year: 'numeric'
              })}
            </div>
          </div>
          <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-1">
            <Activity className="h-3 w-3" />
            {trend.quizzesTaken} quiz{trend.quizzesTaken !== 1 ? 'zes' : ''}
          </div>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-bold ${
            trend.avgScore >= 80 ? 'text-green-600 dark:text-green-400' :
            trend.avgScore >= 60 ? 'text-yellow-600 dark:text-yellow-400' :
            'text-red-600 dark:text-red-400'
          }`}>
            {trend.avgScore}%
          </div>
          {trend.avgScore >= 80 ? (
            <ArrowUpRight className="h-5 w-5 text-green-600 dark:text-green-400 ml-auto" />
          ) : trend.avgScore < 60 ? (
            <ArrowDownRight className="h-5 w-5 text-red-600 dark:text-red-400 ml-auto" />
          ) : null}
        </div>
      </div>
    </div>
  )
}

// Enhanced Topic Card Component
function TopicCard({ topic }) {
  const getTrendIcon = () => {
    if (topic.trend === 'improving') return <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
    if (topic.trend === 'declining') return <TrendingDown className="h-5 w-5 text-red-600 dark:text-red-400" />
    return <Minus className="h-5 w-5 text-neutral-600 dark:text-neutral-400" />
  }

  return (
    <div className="group relative">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-100 to-neutral-200 dark:from-neutral-700 dark:to-neutral-800 rounded-xl blur-md opacity-50 group-hover:opacity-70 transition-opacity"></div>
      <div className="relative bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm rounded-xl p-6 border border-neutral-200/50 dark:border-neutral-700/50 hover:shadow-lg transition-all duration-200 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-bold text-lg text-neutral-900 dark:text-neutral-50">{topic.topic}</h4>
          <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-700">
            {getTrendIcon()}
          </div>
        </div>
        
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="text-center">
            <div className="text-xs text-neutral-600 dark:text-neutral-400 mb-1">Avg Score</div>
            <div className={`text-2xl font-bold ${
              topic.avgPercentage >= 80 ? 'text-green-600 dark:text-green-400' :
              topic.avgPercentage >= 60 ? 'text-yellow-600 dark:text-yellow-400' :
              'text-red-600 dark:text-red-400'
            }`}>
              {topic.avgPercentage}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-neutral-600 dark:text-neutral-400 mb-1">Quizzes</div>
            <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">
              {topic.totalQuizzes}
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-neutral-600 dark:text-neutral-400 mb-1">Last</div>
            <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-50">
              {new Date(topic.lastAttempt).toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric' 
              })}
            </div>
          </div>
        </div>

        {/* Enhanced Progress Bar */}
        <div className="relative w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-3 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              topic.avgPercentage >= 80 ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
              topic.avgPercentage >= 60 ? 'bg-gradient-to-r from-yellow-500 to-amber-500' :
              'bg-gradient-to-r from-red-500 to-orange-500'
            }`}
            style={{ width: `${topic.avgPercentage}%` }}
          />
        </div>
      </div>
    </div>
  )
}