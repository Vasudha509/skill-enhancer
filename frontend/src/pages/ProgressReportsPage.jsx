import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'
import {
  FileText,
  Download,
  Calendar,
  TrendingUp,
  Award,
  Target,
  Clock,
  Sparkles,
  Loader2,
  Eye,
  ChevronRight,
  BarChart3,
  BookOpen,
  Zap,
  CheckCircle
} from 'lucide-react'

export default function ProgressReportsPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [reports, setReports] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)

  useEffect(() => {
    if (user?.studentId) {
      fetchReports()
    }
  }, [user])

  const fetchReports = async () => {
    try {
      setLoading(true)
      console.log('📊 Fetching progress reports...')

      const response = await api.get(
        `/api/analytics/reports/${user.studentId}`
      )

      if (response.data.ok) {
        setReports(response.data.reports || [])
        console.log('✅ Reports loaded:', response.data.reports?.length || 0)
      }

    } catch (err) {
      console.error('❌ Error fetching reports:', err)
    } finally {
      setLoading(false)
    }
  }

  const generateNewReport = async () => {
    try {
      setGenerating(true)
      console.log('🤖 Generating AI progress report...')

      const response = await api.post(
        '/api/analytics/generate-report',
        { studentId: user.studentId }
      )

      if (response.data.ok) {
        console.log('✅ Report generated successfully')
        toast.success('✅ Progress report generated successfully!')
        fetchReports()
      } else {
        toast.success('Failed to generate report: ' + response.data.error)
      }

    } catch (err) {
      console.error('❌ Error generating report:', err)
      toast.success('Error generating report. Please try again.')
    } finally {
      setGenerating(false)
    }
  }

  const viewReport = (report) => {
    setSelectedReport(report)
  }

  const downloadReport = (report) => {
    console.log('📥 Downloading report:', report.reportId)
    // TODO: Implement PDF download
    toast.success('PDF download feature coming soon!')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400">Loading reports...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
              <FileText className="h-10 w-10 text-primary-600" />
              Progress Reports
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              AI-generated comprehensive learning insights
            </p>
          </div>

          <button
            onClick={generateNewReport}
            disabled={generating}
            className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white px-6 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all disabled:cursor-not-allowed flex items-center gap-2"
          >
            {generating ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                Generate New Report
              </>
            )}
          </button>
        </div>

        {/* Reports List */}
        {reports.length === 0 ? (
          <div className="text-center py-20">
            <div className="relative inline-block mb-6">
              <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
              <div className="relative p-6 bg-gradient-to-br from-primary-500 to-accent-500 rounded-2xl shadow-xl">
                <FileText className="h-16 w-16 text-white" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              No Reports Yet
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400 mb-8 max-w-md mx-auto">
              Generate your first AI-powered progress report to get comprehensive insights into your learning journey
            </p>
            <button
              onClick={generateNewReport}
              disabled={generating}
              className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-8 py-4 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all inline-flex items-center gap-3"
            >
              <Sparkles className="h-5 w-5" />
              Generate Your First Report
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reports.map((report) => (
              <ReportCard
                key={report.reportId}
                report={report}
                onView={() => viewReport(report)}
                onDownload={() => downloadReport(report)}
              />
            ))}
          </div>
        )}

        {/* Report Detail Modal */}
        {selectedReport && (
          <ReportDetailModal
            report={selectedReport}
            onClose={() => setSelectedReport(null)}
            onDownload={() => downloadReport(selectedReport)}
          />
        )}
      </div>
    </div>
  )
}

// Report Card Component
function ReportCard({ report, onView, onDownload }) {
  return (
    <div className="group bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-2xl transition-all p-6 border border-neutral-200 dark:border-neutral-700">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="p-3 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl">
          <FileText className="h-6 w-6 text-white" />
        </div>
        <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-medium">
          Complete
        </span>
      </div>

      {/* Date */}
      <div className="flex items-center gap-2 mb-4 text-sm text-neutral-600 dark:text-neutral-400">
        <Calendar className="h-4 w-4" />
        {new Date(report.generatedAt).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        })}
      </div>

      {/* Title */}
      <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-4">
        {report.reportType === 'weekly' ? 'Weekly' : 
         report.reportType === 'monthly' ? 'Monthly' : 
         'Custom'} Progress Report
      </h3>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3 mb-6 p-4 bg-neutral-50 dark:bg-neutral-700/50 rounded-xl">
        <div className="text-center">
          <div className="text-2xl font-bold text-primary-600 dark:text-primary-400">
            {report.stats?.quizzesTaken || 0}
          </div>
          <div className="text-xs text-neutral-600 dark:text-neutral-400">Quizzes</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {report.stats?.avgScore || 0}%
          </div>
          <div className="text-xs text-neutral-600 dark:text-neutral-400">Avg Score</div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onView}
          className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg font-medium transition-all flex items-center justify-center gap-2"
        >
          <Eye className="h-4 w-4" />
          View
        </button>
        <button
          onClick={onDownload}
          className="px-4 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 py-2.5 rounded-lg font-medium transition-all"
        >
          <Download className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// Report Detail Modal Component
function ReportDetailModal({ report, onClose, onDownload }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-primary-600 to-accent-600 text-white p-6 rounded-t-2xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold flex items-center gap-3">
              <FileText className="h-7 w-7" />
              Progress Report
            </h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              ✕
            </button>
          </div>
          <div className="flex items-center gap-4 text-sm text-primary-100">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {new Date(report.generatedAt).toLocaleDateString()}
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              {report.period || 'Last 30 days'}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Overview Stats */}
          <div className="grid md:grid-cols-4 gap-4">
            <StatBox
              icon={<Target className="h-5 w-5" />}
              label="Quizzes Taken"
              value={report.stats?.quizzesTaken || 0}
              color="blue"
            />
            <StatBox
              icon={<CheckCircle className="h-5 w-5" />}
              label="Avg Score"
              value={`${report.stats?.avgScore || 0}%`}
              color="green"
            />
            <StatBox
              icon={<Zap className="h-5 w-5" />}
              label="XP Earned"
              value={report.stats?.xpEarned || 0}
              color="yellow"
            />
            <StatBox
              icon={<Award className="h-5 w-5" />}
              label="Badges"
              value={report.stats?.badgesEarned || 0}
              color="purple"
            />
          </div>

          {/* AI Summary */}
          {report.aiSummary && (
            <div className="bg-gradient-to-br from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 rounded-xl p-6 border-2 border-primary-200 dark:border-primary-800">
              <h3 className="font-bold text-lg mb-3 flex items-center gap-2 text-neutral-900 dark:text-neutral-50">
                <Sparkles className="h-5 w-5 text-primary-600" />
                AI Summary
              </h3>
              <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {report.aiSummary}
              </p>
            </div>
          )}

          {/* Strengths & Improvements */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-6 border-2 border-green-200 dark:border-green-800">
              <h3 className="font-bold text-lg mb-3 flex items-center gap-2 text-green-900 dark:text-green-300">
                <TrendingUp className="h-5 w-5" />
                Strengths
              </h3>
              <ul className="space-y-2">
                {report.strengths?.map((strength, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-green-800 dark:text-green-300">
                    <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{strength}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-orange-50 dark:bg-orange-900/20 rounded-xl p-6 border-2 border-orange-200 dark:border-orange-800">
              <h3 className="font-bold text-lg mb-3 flex items-center gap-2 text-orange-900 dark:text-orange-300">
                <Target className="h-5 w-5" />
                Areas to Improve
              </h3>
              <ul className="space-y-2">
                {report.improvements?.map((improvement, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-orange-800 dark:text-orange-300">
                    <ChevronRight className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{improvement}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommendations */}
          {report.recommendations && (
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-6 border-2 border-purple-200 dark:border-purple-800">
              <h3 className="font-bold text-lg mb-3 flex items-center gap-2 text-purple-900 dark:text-purple-300">
                <BookOpen className="h-5 w-5" />
                Recommendations
              </h3>
              <ul className="space-y-2">
                {report.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-purple-800 dark:text-purple-300">
                    <div className="flex-shrink-0 w-6 h-6 bg-purple-500 text-white rounded-full flex items-center justify-center text-xs font-bold">
                      {idx + 1}
                    </div>
                    <span className="flex-1">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Download Button */}
          <div className="text-center pt-4">
            <button
              onClick={onDownload}
              className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-8 py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all inline-flex items-center gap-2"
            >
              <Download className="h-5 w-5" />
              Download PDF Report
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Stat Box Component
function StatBox({ icon, label, value, color }) {
  const colors = {
    blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    green: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    yellow: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400',
    purple: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400'
  }

  return (
    <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-4">
      <div className={`inline-flex p-2 rounded-lg ${colors[color]} mb-2`}>
        {icon}
      </div>
      <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-1">
        {value}
      </div>
      <div className="text-xs text-neutral-600 dark:text-neutral-400">{label}</div>
    </div>
  )
}