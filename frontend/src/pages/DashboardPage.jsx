import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Card, CardHeader, CardTitle, CardContent, Badge } from '../components/ui'
import axios from 'axios'
import {
  Brain,
  Target,
  Trophy,
  Zap,
  TrendingUp,
  Calendar,
  BookOpen,
  Award,
  Users,
  Sparkles,
  ChevronRight,
  Activity,
  BarChart3,
  Rocket,
  Star,
  Flame  // ✅ Changed from Fire to Flame
} from 'lucide-react'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  
  // ✅ FIX: Initialize with recentQuizzes array
  const [stats, setStats] = useState({
    totalQuizzes: 0,
    averageScore: 0,
    currentStreak: 0,
    totalXP: 0,
    currentLevel: 1,
    nextLevelXP: 100,
    recentQuizzes: [], // ✅ ADD THIS
    upcomingReviews: 0,
    activePaths: 0
  })

  useEffect(() => {
    if (user?.studentId) {
      fetchDashboardData()
    }
  }, [user])

  // ✅ UPDATE THIS FUNCTION
  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      setError('')

      console.log('📊 Fetching dashboard data for:', user.studentId)

      const [quizRes, gamificationRes, reviewsRes, pathsRes] = await Promise.all([
        axios.get(`http://localhost:3001/api/quiz/history/${user.studentId}`),
        axios.get(`http://localhost:3001/api/gamification/student/${user.studentId}`),
        axios.get(`http://localhost:3001/api/spaced-repetition/upcoming/${user.studentId}`),
        axios.get(`http://localhost:3001/api/learning-path/student/${user.studentId}`)
      ])

      console.log('📊 Quiz History Response:', quizRes.data)
      console.log('⚡ Gamification Response:', gamificationRes.data)
      console.log('📅 Reviews Response:', reviewsRes.data)
      console.log('🎯 Learning Paths Response:', pathsRes.data)

      const quizzes = quizRes.data.history || []
      const gamification = gamificationRes.data.gamification || {}
      const reviews = reviewsRes.data.reviews || []
      const paths = pathsRes.data.paths || []

      // Calculate stats
      const totalQuizzes = quizzes.length
      const totalScore = quizzes.reduce((sum, quiz) => sum + (quiz.score || 0), 0)
      const avgScore = totalQuizzes > 0 ? Math.round(totalScore / totalQuizzes) : 0

      // ✅ FIX: Get recent quizzes with proper structure
      const recent = quizzes.slice(0, 5).map(quiz => ({
        topic: quiz.topic,
        score: quiz.score || 0,
        date: quiz.date,
        difficulty: quiz.difficulty || 'medium',
        questions: quiz.questions || [] // ✅ ADD THIS
      }))

      // ✅ FIX: Update stats with correct property name
      setStats({
        totalXP: gamification.totalXP || 0,
        currentLevel: gamification.currentLevel || 1,
        nextLevelXP: gamification.nextLevelXP || 100,
        totalQuizzes,
        averageScore: avgScore,
        currentStreak: gamification.currentStreak || 0,
        upcomingReviews: reviews.length,
        activePaths: paths.length,
        recentQuizzes: recent // ✅ CHANGE FROM recentActivity TO recentQuizzes
      })

      console.log('✅ Dashboard stats updated:', {
        totalQuizzes,
        totalXP: gamification.totalXP,
        level: gamification.currentLevel,
        avgScore,
        recentCount: recent.length
      })

    } catch (err) {
      console.error('❌ Error fetching dashboard data:', err)
      console.error('Error details:', err.response?.data)
      setError('Failed to load dashboard data. Please refresh.')
    } finally {
      setLoading(false)
    }
  }

  // Add this useEffect after component loads
  useEffect(() => {
    checkAssessmentStatus()
  }, [user])

  const checkAssessmentStatus = async () => {
    try {
      const response = await axios.get(
        `http://localhost:3001/api/gamification/student/${user.studentId}`
      )
      
      if (response.data.needsAssessment) {
        navigate('/assessment')
      }
    } catch (err) {
      console.error('Error checking assessment:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary-200 dark:border-primary-900 mx-auto mb-4"></div>
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-primary-500 absolute top-0 left-1/2 -translate-x-1/2"></div>
          </div>
          <p className="text-neutral-600 dark:text-neutral-400 font-medium">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  // ✅ ADD THIS - Show error if exists
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="mb-6">
            <div className="inline-flex p-4 bg-red-100 dark:bg-red-900/20 rounded-full mb-4">
              <Activity className="h-12 w-12 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
            Oops! Something went wrong
          </h2>
          <p className="text-neutral-600 dark:text-neutral-400 mb-6">
            {error}
          </p>
          <button
            onClick={() => {
              setError('')
              fetchDashboardData()
            }}
            className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-soft font-medium transition-all"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Welcome Section - More Engaging */}
        <div className="mb-8 md:mb-12 relative">
          <div className="absolute -top-4 -left-4 w-32 h-32 bg-primary-200/30 dark:bg-primary-900/20 rounded-full blur-3xl"></div>
          <div className="absolute -top-4 -right-4 w-32 h-32 bg-accent-200/30 dark:bg-accent-900/20 rounded-full blur-3xl"></div>
          
          <div className="relative">
            <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
              Welcome back, {user?.name?.split(' ')[0] || 'Student'}! 
              <span className="inline-block animate-wave">👋</span>
            </h1>
            <p className="text-base md:text-lg text-neutral-600 dark:text-neutral-400">
              Ready to level up your skills today? 🚀
            </p>
          </div>
        </div>

        {/* Stats Grid - More Colorful & Fun */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-12">
          
          {/* Total XP Card - Energetic Yellow/Orange */}
          <Card 
            hover 
            className="cursor-pointer bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border-yellow-200/50 dark:border-yellow-800/50 relative overflow-hidden group"
            onClick={() => navigate('/analytics')}
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-300/20 dark:bg-yellow-600/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500"></div>
            <CardContent className="p-6 relative">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-soft bg-gradient-to-br from-yellow-400 to-orange-500 shadow-lg">
                  <Zap className="h-6 w-6 text-white" />
                </div>
                <ChevronRight className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
              </div>
              <div className="text-3xl font-bold bg-gradient-to-r from-yellow-600 to-orange-600 dark:from-yellow-400 dark:to-orange-400 bg-clip-text text-transparent mb-1">
                {stats.totalXP.toLocaleString()}
              </div>
              <div className="text-sm text-yellow-700 dark:text-yellow-300 font-medium">
                Total XP ⚡
              </div>
            </CardContent>
          </Card>

          {/* Level Card - Purple Magic */}
          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-purple-200/50 dark:border-purple-800/50 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-purple-300/20 dark:bg-purple-600/10 rounded-full blur-2xl"></div>
            <CardContent className="p-6 relative">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-soft bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg">
                  <Trophy className="h-6 w-6 text-white" />
                </div>
                <Star className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 bg-clip-text text-transparent mb-1">
                {stats.currentLevel}
              </div>
              <div className="text-sm text-purple-700 dark:text-purple-300 font-medium">
                Level 🏆
              </div>
              <div className="text-xs text-purple-600 dark:text-purple-400 mt-2">
                {stats.totalXP}/{stats.nextLevelXP} XP
              </div>
            </CardContent>
          </Card>

          {/* Quizzes Card - Blue Energy */}
          <Card 
            hover 
            className="cursor-pointer bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border-blue-200/50 dark:border-blue-800/50 relative overflow-hidden group"
            onClick={() => navigate('/quiz')}
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-300/20 dark:bg-blue-600/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500"></div>
            <CardContent className="p-6 relative">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-soft bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg">
                  <Brain className="h-6 w-6 text-white" />
                </div>
                <ChevronRight className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 dark:from-blue-400 dark:to-cyan-400 bg-clip-text text-transparent mb-1">
                {stats.totalQuizzes}
              </div>
              <div className="text-sm text-blue-700 dark:text-blue-300 font-medium">
                Quizzes Taken 🧠
              </div>
            </CardContent>
          </Card>

          {/* Avg Score Card - Green Success */}
          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200/50 dark:border-green-800/50 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-green-300/20 dark:bg-green-600/10 rounded-full blur-2xl"></div>
            <CardContent className="p-6 relative">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-soft bg-gradient-to-br from-green-500 to-emerald-500 shadow-lg">
                  <Target className="h-6 w-6 text-white" />
                </div>
                <Sparkles className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div className="text-3xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 dark:from-green-400 dark:to-emerald-400 bg-clip-text text-transparent mb-1">
                {stats.avgScore}%
              </div>
              <div className="text-sm text-green-700 dark:text-green-300 font-medium">
                Average Score 🎯
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions - More Visual */}
        <div className="mb-8 md:mb-12">
          <h2 className="text-xl md:text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
            <Rocket className="h-6 w-6 text-primary-600 dark:text-primary-400" />
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <QuickActionCard
              icon={<Brain />}
              label="Take Quiz"
              onClick={() => navigate('/quiz')}
              color="blue"
            />
            <QuickActionCard
              icon={<Target />}
              label="Learning Path"
              onClick={() => navigate('/learning-path')}
              color="purple"
            />
            <QuickActionCard
              icon={<Calendar />}
              label="Reviews"
              onClick={() => navigate('/reviews')}
              badge={stats.upcomingReviews > 0 ? stats.upcomingReviews : null}
              color="orange"
            />
            <QuickActionCard
              icon={<Users />}
              label="Study Groups"
              onClick={() => navigate('/study-groups')}
              color="green"
            />
            <QuickActionCard
              icon={<Sparkles />}
              label="Resources"
              onClick={() => navigate('/content-recommendations')}
              color="pink"
            />
            <QuickActionCard
              icon={<Award />}
              label="Progress"
              onClick={() => navigate('/progress-reports')}
              color="yellow"
            />
            <QuickActionCard
              icon={<BarChart3 />}
              label="Analytics"
              onClick={() => navigate('/analytics')}
              color="cyan"
            />
            <QuickActionCard
              icon={<BookOpen />}
              label="Learning"
              onClick={() => navigate('/learning')}
              color="indigo"
            />
          </div>
        </div>

        {/* Two Column Layout */}
        <div className="grid lg:grid-cols-3 gap-6 md:gap-8">
          
          {/* Recent Activity - ✅ FIX THIS SECTION */}
          <div className="lg:col-span-2">
            <Card className="shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                    Recent Activity
                  </CardTitle>
                  <button
                    onClick={() => navigate('/analytics')}
                    className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium flex items-center gap-1 hover:gap-2 transition-all"
                  >
                    View All
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                {/* ✅ FIX: Check recentQuizzes instead of recentActivity */}
                {!stats.recentQuizzes || stats.recentQuizzes.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="relative inline-block mb-6">
                      <div className="absolute inset-0 bg-primary-200/30 dark:bg-primary-800/30 rounded-full blur-xl"></div>
                      <Brain className="h-20 w-20 text-primary-400 dark:text-primary-600 relative" />
                    </div>
                    <p className="text-lg text-neutral-600 dark:text-neutral-400 mb-6 font-medium">
                      No quizzes taken yet
                    </p>
                    <p className="text-sm text-neutral-500 dark:text-neutral-500 mb-6">
                      Start your learning journey by taking your first quiz! 🚀
                    </p>
                    <button
                      onClick={() => navigate('/quiz')}
                      className="bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600 text-white px-8 py-4 rounded-soft font-medium transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
                    >
                      Take Your First Quiz 🎯
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* ✅ FIX: Map over recentQuizzes */}
                    {stats.recentQuizzes.map((activity, idx) => (
                      <ActivityItem key={idx} activity={activity} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            
            {/* Streak Card - Fire Theme */}
            <Card className="bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-900/20 dark:to-red-900/20 border-orange-200/50 dark:border-orange-800/50 shadow-lg">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
                    Current Streak
                  </h3>
                  <div className="p-2 rounded-soft bg-gradient-to-br from-orange-500 to-red-500 shadow-lg">
                    <Flame className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="text-4xl font-bold bg-gradient-to-r from-orange-600 to-red-600 dark:from-orange-400 dark:to-red-400 bg-clip-text text-transparent mb-2">
                  {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'} 🔥
                </div>
                <p className="text-sm text-orange-700 dark:text-orange-300">
                  Keep learning daily to maintain your streak!
                </p>
              </CardContent>
            </Card>

            {/* Level Progress */}
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                  Level Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-neutral-600 dark:text-neutral-400 font-medium">Level {stats.currentLevel}</span>
                    <span className="text-neutral-600 dark:text-neutral-400 font-medium">Level {stats.currentLevel + 1}</span>
                  </div>
                  <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-4 shadow-inner">
                    <div
                      className="bg-gradient-to-r from-primary-500 via-accent-500 to-primary-600 h-4 rounded-full transition-all duration-500 shadow-lg relative overflow-hidden"
                      style={{
                        width: `${Math.min((stats.totalXP / stats.nextLevelXP) * 100, 100)}%`
                      }}
                    >
                      <div className="absolute inset-0 bg-white/20 animate-shimmer"></div>
                    </div>
                  </div>
                  <div className="text-sm text-neutral-600 dark:text-neutral-400 mt-3 text-center font-medium">
                    {stats.totalXP} / {stats.nextLevelXP} XP
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Active Learning Paths */}
            {stats.activeLearningPaths > 0 && (
              <Card className="shadow-lg bg-gradient-to-br from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                    Active Paths
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <div className="text-5xl font-bold bg-gradient-to-r from-primary-600 to-accent-600 dark:from-primary-400 dark:to-accent-400 bg-clip-text text-transparent mb-3">
                      {stats.activeLearningPaths}
                    </div>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4">
                      Learning paths in progress 🎯
                    </p>
                    <button
                      onClick={() => navigate('/learning-path')}
                      className="w-full bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600 text-white px-4 py-3 rounded-soft font-medium transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
                    >
                      View Paths
                    </button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Quick Action Card Component - Colorful
function QuickActionCard({ icon, label, onClick, badge, color = 'blue' }) {
  const colors = {
    blue: 'from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border-blue-200/50 dark:border-blue-800/50 text-blue-600 dark:text-blue-400 hover:from-blue-100 hover:to-cyan-100 dark:hover:from-blue-900/30 dark:hover:to-cyan-900/30',
    purple: 'from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-purple-200/50 dark:border-purple-800/50 text-purple-600 dark:text-purple-400 hover:from-purple-100 hover:to-pink-100 dark:hover:from-purple-900/30 dark:hover:to-pink-900/30',
    orange: 'from-orange-50 to-red-50 dark:from-orange-900/20 dark:to-red-900/20 border-orange-200/50 dark:border-orange-800/50 text-orange-600 dark:text-orange-400 hover:from-orange-100 hover:to-red-100 dark:hover:from-orange-900/30 dark:hover:to-red-900/30',
    green: 'from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200/50 dark:border-green-800/50 text-green-600 dark:text-green-400 hover:from-green-100 hover:to-emerald-100 dark:hover:from-green-900/30 dark:hover:to-emerald-900/30',
    pink: 'from-pink-50 to-rose-50 dark:from-pink-900/20 dark:to-rose-900/20 border-pink-200/50 dark:border-pink-800/50 text-pink-600 dark:text-pink-400 hover:from-pink-100 hover:to-rose-100 dark:hover:from-pink-900/30 dark:hover:to-rose-900/30',
    yellow: 'from-yellow-50 to-amber-50 dark:from-yellow-900/20 dark:to-amber-900/20 border-yellow-200/50 dark:border-yellow-800/50 text-yellow-600 dark:text-yellow-400 hover:from-yellow-100 hover:to-amber-100 dark:hover:from-yellow-900/30 dark:hover:to-amber-900/30',
    cyan: 'from-cyan-50 to-teal-50 dark:from-cyan-900/20 dark:to-teal-900/20 border-cyan-200/50 dark:border-cyan-800/50 text-cyan-600 dark:text-cyan-400 hover:from-cyan-100 hover:to-teal-100 dark:hover:from-cyan-900/30 dark:hover:to-teal-900/30',
    indigo: 'from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 border-indigo-200/50 dark:border-indigo-800/50 text-indigo-600 dark:text-indigo-400 hover:from-indigo-100 hover:to-blue-100 dark:hover:from-indigo-900/30 dark:hover:to-blue-900/30'
  }

  return (
    <Card 
      className={`cursor-pointer relative bg-gradient-to-br ${colors[color]} transition-all duration-300 transform hover:scale-105 hover:shadow-lg`}
      onClick={onClick}
    >
      <CardContent className="p-6 text-center">
        {badge && (
          <Badge 
            variant="primary" 
            className="absolute top-2 right-2 shadow-lg animate-pulse"
          >
            {badge}
          </Badge>
        )}
        <div className={`mb-3 flex justify-center ${colors[color].split(' ')[0]}`}>
          <div className="h-10 w-10">{icon}</div>
        </div>
        <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">
          {label}
        </div>
      </CardContent>
    </Card>
  )
}

// Activity Item Component - More Visual
function ActivityItem({ activity }) {
  // ✅ ADD SAFETY CHECK
  if (!activity) return null
  
  const total = activity.questions?.length || 10 // Default to 10 if questions not available
  const score = activity.score || 0
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0

  return (
    <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-neutral-50 to-neutral-100 dark:from-neutral-800/50 dark:to-neutral-800/30 rounded-soft hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]">
      <div className={`flex-shrink-0 w-14 h-14 rounded-full flex items-center justify-center shadow-lg ${
        percentage >= 80 ? 'bg-gradient-to-br from-green-400 to-emerald-500' :
        percentage >= 60 ? 'bg-gradient-to-br from-blue-400 to-cyan-500' :
        'bg-gradient-to-br from-red-400 to-rose-500'
      }`}>
        <Brain className="h-6 w-6 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-neutral-900 dark:text-neutral-50 text-base truncate mb-1">
          {activity.topic || 'Unknown Topic'}
        </div>
        <div className="text-sm text-neutral-600 dark:text-neutral-400">
          {score}/{total} • <span className="font-medium">{percentage}%</span>
          {activity.difficulty && (
            <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-700">
              {activity.difficulty}
            </span>
          )}
        </div>
      </div>
      <div className="text-sm text-neutral-500 dark:text-neutral-400 flex-shrink-0 font-medium">
        {activity.date ? new Date(activity.date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric'
        }) : 'Recently'}
      </div>
    </div>
  )
}