import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui'
import api from '../services/api'
import telemetry from '../services/telemetry'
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
  Flame,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Gift
} from 'lucide-react'

// All available quiz topics
const ALL_TOPICS = [
  'Python', 'JavaScript', 'React', 'Data Structures', 'Algorithms',
  'HTML', 'CSS', 'SQL', 'Machine Learning', 'Web Development',
  'Object Oriented Programming'
]

// Level names
const LEVEL_NAMES = {
  1: 'Beginner',
  2: 'Learner',
  3: 'Intermediate',
  4: 'Advanced',
  5: 'Expert',
}

const QOD_BANK = {
  Python: [
    { id: 'py-1', question: 'Which Python structure stores key-value pairs?', options: ['List', 'Tuple', 'Set', 'Dictionary'], answerIndex: 3 },
    { id: 'py-2', question: 'Which keyword creates a function in Python?', options: ['func', 'def', 'lambda', 'function'], answerIndex: 1 },
  ],
  JavaScript: [
    { id: 'js-1', question: 'Which method creates a new array with items matching a condition?', options: ['map()', 'filter()', 'reduce()', 'slice()'], answerIndex: 1 },
    { id: 'js-2', question: 'What does === compare in JavaScript?', options: ['Only value', 'Only type', 'Type and value', 'Reference only'], answerIndex: 2 },
  ],
  React: [
    { id: 're-1', question: 'Which hook stores local component state?', options: ['useMemo', 'useState', 'useRef', 'useContext'], answerIndex: 1 },
    { id: 're-2', question: 'What is the purpose of useEffect?', options: ['Store state', 'Handle side effects', 'Style components', 'Create routes'], answerIndex: 1 },
  ],
  Algorithms: [
    { id: 'algo-1', question: 'Binary search time complexity on sorted data is:', options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], answerIndex: 1 },
    { id: 'algo-2', question: 'Which strategy solves overlapping subproblems efficiently?', options: ['Greedy', 'Backtracking', 'Dynamic Programming', 'Brute force'], answerIndex: 2 },
  ],
  'Data Structures': [
    { id: 'ds-1', question: 'Which structure follows FIFO order?', options: ['Stack', 'Queue', 'Heap', 'Tree'], answerIndex: 1 },
    { id: 'ds-2', question: 'Average lookup complexity of a hash table is:', options: ['O(1)', 'O(n)', 'O(log n)', 'O(n^2)'], answerIndex: 0 },
  ],
}

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mlInsights, setMlInsights] = useState(null)
  const [questionOfDay, setQuestionOfDay] = useState(null)
  const [qodSelectedOption, setQodSelectedOption] = useState(null)
  const [qodFeedback, setQodFeedback] = useState('')
  const [qodClosing, setQodClosing] = useState(false)

  const [stats, setStats] = useState({
    totalQuizzes: 0,
    todayQuizCount: 0,
    todayBestScore: 0,
    averageScore: 0,
    recentQuizzes: [],
    topicPerformance: {},
    recommendedTopics: [],
    currentLevel: 1,
    totalXP: 0,
    nextMilestoneXP: 100,
    currentStreak: 0,
    longestStreak: 0,
    recentPerformance: [],
    levelTrend: 'stable',
    upcomingReviews: 0,
    activePaths: 0,
    isNewStudent: true,
  })

  useEffect(() => {
    if (user?.studentId) {
      fetchDashboardData()
      telemetry.trackPageView('dashboard')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  useEffect(() => {
    if (user?.studentId) {
      checkAssessmentStatus()
      // Fetch ML insights in background
      Promise.all([
        telemetry.getProfile(user.studentId).catch(() => null),
        telemetry.getForecast(user.studentId).catch(() => null),
        telemetry.getWeakTopics(user.studentId).catch(() => null)
      ]).then(([profile, forecast, weakTopics]) => {
        if (profile || forecast || weakTopics) {
          setMlInsights({ profile, forecast, weakTopics })
        }
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  useEffect(() => {
    if (user?.studentId) {
      initializeQuestionOfDay()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.studentId, stats.topicPerformance, stats.recommendedTopics, mlInsights])

  const getQuestionOfDayKey = () => {
    const today = new Date().toISOString().split('T')[0]
    return `qod_solved_${user?.studentId}_${today}`
  }

  const initializeQuestionOfDay = () => {
    const solvedKey = getQuestionOfDayKey()
    const solved = localStorage.getItem(solvedKey) === 'true'

    if (solved) {
      setQuestionOfDay(null)
      return
    }

    const weakFromMl = (mlInsights?.weakTopics || [])
      .map((w) => w.topic)
      .filter(Boolean)

    const weakFromStats = Object.entries(stats.topicPerformance || {})
      .filter(([, d]) => (d.average || 100) < 60)
      .sort((a, b) => (a[1].average || 100) - (b[1].average || 100))
      .map(([topic]) => topic)

    const recommended = (stats.recommendedTopics || [])
      .map((t) => t.topic)
      .filter(Boolean)

    const studied = Object.keys(stats.topicPerformance || {})

    const priorityTopics = [...weakFromMl, ...weakFromStats, ...recommended, ...studied]
      .filter((t, idx, arr) => t && arr.indexOf(t) === idx)

    const fallbackTopic = ALL_TOPICS.find((t) => QOD_BANK[t]) || 'JavaScript'
    const selectedTopic = priorityTopics.find((t) => QOD_BANK[t]) || fallbackTopic

    const pool = QOD_BANK[selectedTopic] || QOD_BANK[fallbackTopic]
    const dayNumber = Math.floor(new Date().getTime() / (1000 * 60 * 60 * 24))
    const studentSeed = (user?.studentId || '').split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
    const index = (dayNumber + studentSeed) % pool.length

    setQuestionOfDay({
      ...pool[index],
      topic: selectedTopic,
    })
  }

  const handleQuestionOfDayAnswer = (optionIndex) => {
    if (!questionOfDay) return

    setQodSelectedOption(optionIndex)

    if (optionIndex === questionOfDay.answerIndex) {
      localStorage.setItem(getQuestionOfDayKey(), 'true')
      setQodFeedback('Correct! Great work. Your dashboard is now unlocked.')
      setQodClosing(true)

      // Delay removal briefly so students can see success feedback and smooth collapse.
      setTimeout(() => {
        setQuestionOfDay(null)
        setQodFeedback('')
        setQodSelectedOption(null)
        setQodClosing(false)
      }, 800)
      return
    }

    setQodFeedback('Not quite. Try again to unlock the rest of your dashboard view.')
  }

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      setError('')

      // 1. Track visit for streak (fire and forget)
      let visitData = null
      try {
        const visitRes = await api.post('/api/gamification/track-visit', {
          studentId: user.studentId
        })
        visitData = visitRes.data
      } catch {
        // Non-critical
      }

      // 2. Fetch all dashboard data in parallel
      const [quizRes, gamificationRes, reviewsRes, pathsRes] = await Promise.all([
        api.get(`/api/quiz/history/${user.studentId}`).catch(() => ({ data: { history: [] } })),
        api.get(`/api/gamification/student/${user.studentId}`).catch(() => ({ data: { gamification: {} } })),
        api.get(`/api/spaced-repetition/upcoming/${user.studentId}`).catch(() => ({ data: { reviews: [] } })),
        api.get(`/api/learning-path/student/${user.studentId}`).catch(() => ({ data: { paths: [] } }))
      ])

      const quizzes = quizRes.data.history || []
      const gamification = gamificationRes.data.gamification || {}
      const reviews = reviewsRes.data.reviews || []
      const paths = pathsRes.data.paths || []

      // 3. Quiz stats
      const totalQuizzes = quizzes.length
      const isNewStudent = totalQuizzes === 0

      // Today's quizzes
      const today = new Date().toISOString().split('T')[0]
      const todayQuizzes = quizzes.filter(q => {
        const qDate = new Date(q.date).toISOString().split('T')[0]
        return qDate === today
      })
      const todayQuizCount = todayQuizzes.length
      const todayBestScore = todayQuizzes.length > 0
        ? Math.max(...todayQuizzes.map(q => q.score || 0))
        : 0

      // Overall average score (score is already 0-100 percentage)
      const averageScore = totalQuizzes > 0
        ? Math.round(quizzes.reduce((sum, q) => sum + (q.score || 0), 0) / totalQuizzes)
        : 0

      // 4. Recent quizzes with correct fields
      const recentQuizzes = quizzes.slice(0, 5).map(q => ({
        topic: q.topic || 'General',
        score: q.score || 0,
        correctCount: q.correctCount || 0,
        totalQuestions: q.totalQuestions || 0,
        difficulty: q.difficulty || 'medium',
        date: q.date,
      }))

      // 5. Topic performance
      const topicMap = {}
      quizzes.forEach(q => {
        const topic = q.topic || 'General'
        if (!topicMap[topic]) {
          topicMap[topic] = { totalScore: 0, count: 0, lastDate: q.date }
        }
        topicMap[topic].totalScore += q.score || 0
        topicMap[topic].count++
        if (new Date(q.date) > new Date(topicMap[topic].lastDate)) {
          topicMap[topic].lastDate = q.date
        }
      })

      const topicPerformance = {}
      Object.entries(topicMap).forEach(([topic, data]) => {
        topicPerformance[topic] = {
          avgScore: Math.round(data.totalScore / data.count),
          attempts: data.count,
          lastAttempt: data.lastDate,
        }
      })

      // 6. Smart recommendations
      const recommendedTopics = buildRecommendations(topicPerformance, isNewStudent)

      // 7. Gamification data
      const currentStreak = visitData?.currentStreak ?? gamification.currentStreak ?? 0
      const longestStreak = visitData?.longestStreak ?? gamification.longestStreak ?? 0

      // Determine level trend
      const recentPerf = gamification.recentPerformance || []
      let levelTrend = 'stable'
      if (recentPerf.length >= 2) {
        const lastTwo = recentPerf.slice(-2)
        if (lastTwo[1]?.level > lastTwo[0]?.level) levelTrend = 'up'
        else if (lastTwo[1]?.level < lastTwo[0]?.level) levelTrend = 'down'
      }

      setStats({
        totalQuizzes,
        todayQuizCount,
        todayBestScore,
        averageScore,
        recentQuizzes,
        topicPerformance,
        recommendedTopics,
        currentLevel: gamification.currentLevel || 1,
        totalXP: gamification.totalXP || 0,
        nextMilestoneXP: gamification.nextMilestoneXP || 100,
        currentStreak,
        longestStreak,
        recentPerformance: recentPerf,
        levelTrend,
        upcomingReviews: reviews.length,
        activePaths: paths.length,
        isNewStudent,
      })

    } catch (err) {
      console.error('Error fetching dashboard data:', err)
      setError('Failed to load dashboard data. Please refresh.')
    } finally {
      setLoading(false)
    }
  }

  // Build smart recommendations based on performance
  function buildRecommendations(topicPerformance, isNewStudent) {
    if (isNewStudent) {
      return [
        { topic: 'Python', label: 'Great for beginners', type: 'suggested' },
        { topic: 'HTML', label: 'Start with web basics', type: 'suggested' },
        { topic: 'Data Structures', label: 'Core CS fundamentals', type: 'suggested' },
      ]
    }

    const recs = []

    // Weak topics (below 60%)
    const weakTopics = Object.entries(topicPerformance)
      .filter(([, d]) => d.avgScore < 60)
      .sort((a, b) => a[1].avgScore - b[1].avgScore)
      .slice(0, 2)
      .map(([topic, d]) => ({
        topic,
        label: `Needs practice - ${d.avgScore}%`,
        type: 'weak',
      }))
    recs.push(...weakTopics)

    // Improving topics (60-79%)
    if (recs.length < 3) {
      const improving = Object.entries(topicPerformance)
        .filter(([, d]) => d.avgScore >= 60 && d.avgScore < 80)
        .sort((a, b) => a[1].avgScore - b[1].avgScore)
        .slice(0, 3 - recs.length)
        .map(([topic, d]) => ({
          topic,
          label: `Keep improving - ${d.avgScore}%`,
          type: 'improving',
        }))
      recs.push(...improving)
    }

    // New untried topics
    if (recs.length < 3) {
      const tried = Object.keys(topicPerformance)
      const untried = ALL_TOPICS
        .filter(t => !tried.includes(t))
        .slice(0, 3 - recs.length)
        .map(topic => ({
          topic,
          label: 'New topic',
          type: 'new',
        }))
      recs.push(...untried)
    }

    // If still empty, suggest strong topics for mastery
    if (recs.length === 0) {
      const strong = Object.entries(topicPerformance)
        .sort((a, b) => b[1].avgScore - a[1].avgScore)
        .slice(0, 3)
        .map(([topic, d]) => ({
          topic,
          label: `Master it - ${d.avgScore}%`,
          type: 'strong',
        }))
      recs.push(...strong)
    }

    return recs.slice(0, 3)
  }

  const checkAssessmentStatus = async () => {
    try {
      const response = await api.get(`/api/assessment/check/${user.studentId}`)
      if (response.data.needsAssessment) {
        navigate('/assessment')
      }
    } catch {
      // Non-critical
    }
  }

  // XP progress within current milestone
  const xpProgress = Math.min((stats.totalXP / Math.max(stats.nextMilestoneXP, 1)) * 100, 100)
  const xpRemaining = Math.max(stats.nextMilestoneXP - stats.totalXP, 0)

  const missionItems = [
    {
      id: 'qod',
      title: 'Question of the Day',
      done: !questionOfDay,
      detail: !questionOfDay ? 'Solved for today' : 'Pending'
    },
    {
      id: 'quiz',
      title: 'Take 1 Quiz',
      done: stats.todayQuizCount > 0,
      detail: stats.todayQuizCount > 0 ? `${stats.todayQuizCount} done today` : '0 of 1 completed'
    },
    {
      id: 'review',
      title: 'Complete 1 Review',
      done: stats.upcomingReviews === 0,
      detail: stats.upcomingReviews === 0 ? 'All caught up' : `${stats.upcomingReviews} pending`
    }
  ]

  const missionDoneCount = missionItems.filter(item => item.done).length
  const missionProgress = Math.round((missionDoneCount / missionItems.length) * 100)

  // ========== LOADING ==========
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

  // ========== ERROR ==========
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
          <p className="text-neutral-600 dark:text-neutral-400 mb-6">{error}</p>
          <button
            onClick={() => { setError(''); fetchDashboardData() }}
            className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-soft font-medium transition-all"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  // ========== MAIN DASHBOARD ==========
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">

        {/* ===== WELCOME BANNER ===== */}
        <div className="mb-8 relative">
          <div className="absolute -top-4 -left-4 w-32 h-32 bg-primary-200/30 dark:bg-primary-900/20 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -top-4 -right-4 w-32 h-32 bg-accent-200/30 dark:bg-accent-900/20 rounded-full blur-3xl pointer-events-none"></div>
          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-1 flex items-center gap-3">
                Welcome back, {user?.name?.split(' ')[0] || 'Student'}!
              </h1>
              <p className="text-base text-neutral-600 dark:text-neutral-400">
                {stats.isNewStudent
                  ? 'Start your learning journey today!'
                  : stats.currentStreak > 0
                  ? `${stats.currentStreak} day streak! Keep the momentum going.`
                  : 'Ready to level up your skills today!'}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-neutral-800 shadow-md border border-neutral-200/60 dark:border-neutral-700/60 text-sm text-neutral-600 dark:text-neutral-400 font-medium shrink-0">
              <Calendar className="h-4 w-4 text-primary-500" />
              {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
          </div>
        </div>

        {/* ===== QUESTION OF THE DAY ===== */}
        {questionOfDay && (
          <Card className={`mb-8 bg-gradient-to-r from-amber-50 via-orange-50 to-rose-50 dark:from-amber-900/20 dark:via-orange-900/20 dark:to-rose-900/20 border-amber-200/60 dark:border-amber-800/60 shadow-lg transition-all duration-500 overflow-hidden ${qodClosing ? 'opacity-0 max-h-0 mb-0' : 'opacity-100 max-h-[500px]'}`}>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-1">
                    Question Of The Day
                  </p>
                  <h3 className="text-base md:text-lg font-semibold text-neutral-900 dark:text-neutral-50 leading-snug">
                    {questionOfDay.question}
                  </h3>
                </div>
                <div className="shrink-0 px-2.5 py-1 rounded-full bg-white/80 dark:bg-neutral-800/80 border border-amber-200 dark:border-amber-700 text-[11px] font-medium text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Daily
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {questionOfDay.options.map((option, idx) => {
                  const isSelected = qodSelectedOption === idx
                  const isCorrect = idx === questionOfDay.answerIndex

                  return (
                    <button
                      key={option}
                      onClick={() => handleQuestionOfDayAnswer(idx)}
                      className={`text-left px-4 py-3 rounded-lg border transition-all duration-200 font-medium text-sm ${
                        isSelected && isCorrect
                          ? 'bg-green-50 dark:bg-green-900/30 border-green-400 dark:border-green-700 text-green-700 dark:text-green-300'
                          : isSelected
                          ? 'bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-700 dark:text-red-300'
                          : 'bg-white dark:bg-neutral-800 border-neutral-200/70 dark:border-neutral-700 hover:border-amber-300 dark:hover:border-amber-700 text-neutral-800 dark:text-neutral-100'
                      }`}
                    >
                      {option}
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
                <p className={`text-xs font-medium ${
                  qodFeedback.startsWith('Correct')
                    ? 'text-green-700 dark:text-green-300'
                    : qodFeedback
                    ? 'text-red-700 dark:text-red-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}>
                  {qodFeedback || 'Solve this to continue your dashboard flow for today.'}
                </p>
                <span className="text-[11px] px-2 py-1 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-medium">
                  Topic: {questionOfDay.topic}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== ROW 1: START QUIZ + LEVEL SIDEBAR ===== */}
        <div className="grid lg:grid-cols-3 items-start gap-6 mb-8">

          {/* LEFT (2 cols): Quiz + Daily Goals */}
          <div className="lg:col-span-2 flex flex-col gap-6">

            {/* Quiz Recommendations Card */}
            <Card className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-900/20 dark:via-indigo-900/20 dark:to-purple-900/20 border-blue-200/50 dark:border-blue-800/50 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-blue-300/20 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-purple-300/20 dark:bg-purple-600/10 rounded-full blur-3xl pointer-events-none"></div>

              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-3 text-xl md:text-2xl">
                  <div className="p-3 rounded-soft bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
                    <Brain className="h-6 w-6 text-white" />
                  </div>
                  <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent">
                    {stats.isNewStudent ? 'Start Your First Quiz' : 'Continue Learning'}
                  </span>
                  <Sparkles className="h-5 w-5 text-yellow-500 animate-pulse" />
                </CardTitle>
              </CardHeader>

              <CardContent className="relative space-y-5">
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  {stats.isNewStudent
                    ? 'Choose a topic to begin your learning journey'
                    : stats.recommendedTopics.some(t => t.type === 'weak')
                    ? 'Focus on these topics to improve your overall score'
                    : 'Keep building your skills with these recommendations'}
                </p>

                {/* Topic recommendation cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(stats.recommendedTopics || []).slice(0, 3).map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => navigate('/quiz', { state: { topic: item.topic } })}
                      className={`p-4 rounded-xl border-2 transition-all duration-300 transform hover:scale-105 hover:shadow-lg text-left group ${
                        item.type === 'weak'
                          ? 'bg-orange-50 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700'
                          : item.type === 'new' || item.type === 'suggested'
                          ? 'bg-green-50 dark:bg-green-900/30 border-green-300 dark:border-green-700'
                          : item.type === 'improving'
                          ? 'bg-yellow-50 dark:bg-yellow-900/30 border-yellow-300 dark:border-yellow-700'
                          : 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-neutral-900 dark:text-neutral-50 text-sm group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                          {item.topic}
                        </span>
                        <ChevronRight className="h-4 w-4 text-neutral-400 group-hover:text-primary-500 group-hover:translate-x-1 transition-all" />
                      </div>
                      <div className="text-xs">
                        {item.type === 'weak' && <span className="text-orange-600 dark:text-orange-400 font-medium">{item.label}</span>}
                        {item.type === 'improving' && <span className="text-yellow-700 dark:text-yellow-400 font-medium">{item.label}</span>}
                        {(item.type === 'new' || item.type === 'suggested') && <span className="text-green-600 dark:text-green-400 font-medium">{item.label}</span>}
                        {item.type === 'strong' && <span className="text-blue-600 dark:text-blue-400 font-medium">{item.label}</span>}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Browse all topics button */}
                <button
                  onClick={() => navigate('/quiz-selection')}
                  className="w-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 hover:from-blue-600 hover:via-indigo-600 hover:to-purple-600 text-white px-8 py-4 rounded-xl font-bold text-base transition-all shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-3"
                >
                  <Rocket className="h-5 w-5" />
                  Browse All Topics & Start Quiz
                  <ChevronRight className="h-5 w-5" />
                </button>
              </CardContent>
            </Card>

            {/* Daily Mission Panel */}
            <Card className="bg-gradient-to-br from-white to-blue-50/70 dark:from-neutral-800 dark:to-neutral-800/80 border border-blue-200/60 dark:border-blue-800/50 shadow-md">
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow">
                      <Gift className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50">Daily Mission</h3>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Complete all 3 tasks to finish today strong</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                    {missionDoneCount}/3 done
                  </span>
                </div>

                <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2.5 mb-4">
                  <div
                    className="h-2.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                    style={{ width: `${missionProgress}%` }}
                  ></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {missionItems.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border ${
                        item.done
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                          : 'bg-white dark:bg-neutral-800 border-neutral-200/70 dark:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <CheckCircle2 className={`h-4 w-4 ${item.done ? 'text-green-600 dark:text-green-400' : 'text-neutral-400'}`} />
                        <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{item.title}</p>
                      </div>
                      <p className={`text-[11px] ${item.done ? 'text-green-700 dark:text-green-300' : 'text-neutral-500 dark:text-neutral-400'}`}>
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>

                {missionDoneCount === 3 ? (
                  <div className="mt-4 p-3 rounded-lg bg-gradient-to-r from-emerald-100 to-green-100 dark:from-emerald-900/30 dark:to-green-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm font-medium text-center">
                    Mission complete! Claim your bonus XP in your next quiz.
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-neutral-500 dark:text-neutral-400">
                    Tip: Finish the Question of the Day and one quiz to quickly hit 2/3 progress.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Daily Goals Row */}
            <div className="grid grid-cols-3 gap-4">
              {/* Goal 1: Take a Quiz Today */}
              <Card className="bg-white dark:bg-neutral-800 border border-neutral-200/60 dark:border-neutral-700/60 shadow-md">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40">
                      <Brain className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-xs text-neutral-500">Today</span>
                  </div>
                  <div className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-1">Take a Quiz</div>
                  <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-1.5 mb-1">
                    <div
                      className={`h-1.5 rounded-full transition-all ${stats.todayQuizCount > 0 ? 'bg-blue-500' : 'bg-neutral-300 dark:bg-neutral-600'}`}
                      style={{ width: stats.todayQuizCount > 0 ? '100%' : '0%' }}
                    ></div>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {stats.todayQuizCount > 0
                      ? `${stats.todayQuizCount} quiz${stats.todayQuizCount !== 1 ? 'zes' : ''} done today!`
                      : '0 / 1 completed'}
                  </p>
                </CardContent>
              </Card>

              {/* Goal 2: Score Percentile */}
              <Card className="bg-white dark:bg-neutral-800 border border-neutral-200/60 dark:border-neutral-700/60 shadow-md">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/40">
                      <Target className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <span className="text-xs text-neutral-500">Goal</span>
                  </div>
                  <div className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-1">Score 70%+</div>
                  <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-1.5 mb-1">
                    <div
                      className={`h-1.5 rounded-full transition-all ${
                        stats.todayBestScore >= 70 ? 'bg-green-500' :
                        stats.averageScore >= 70 ? 'bg-green-400' :
                        'bg-yellow-400'
                      }`}
                      style={{ width: `${Math.min(stats.todayQuizCount > 0 ? stats.todayBestScore : stats.averageScore, 100)}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {stats.todayQuizCount > 0
                      ? stats.todayBestScore >= 70
                        ? `Best today: ${stats.todayBestScore}% - Great!`
                        : `Best today: ${stats.todayBestScore}% - Keep trying`
                      : stats.averageScore > 0
                      ? `${stats.averageScore}% avg - ${stats.averageScore >= 70 ? 'on track!' : 'keep going'}`
                      : 'Take a quiz to start'}
                  </p>
                </CardContent>
              </Card>

              {/* Goal 3: Active Streak */}
              <Card className="bg-white dark:bg-neutral-800 border border-neutral-200/60 dark:border-neutral-700/60 shadow-md">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2 rounded-lg bg-orange-100 dark:bg-orange-900/40">
                      <Flame className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    </div>
                    <span className="text-xs text-neutral-500">Streak</span>
                  </div>
                  <div className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-1">Stay Active</div>
                  <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-1.5 mb-1">
                    <div
                      className="bg-orange-500 h-1.5 rounded-full transition-all"
                      style={{ width: `${Math.min((stats.currentStreak / 7) * 100, 100)}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {stats.currentStreak} day{stats.currentStreak !== 1 ? 's' : ''} streak
                    {stats.longestStreak > stats.currentStreak ? ` (best: ${stats.longestStreak})` : ''}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* RIGHT SIDEBAR: Level, Stats, Streak */}
          <div className="flex flex-col gap-4">

            {/* Level Card */}
            <Card className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-purple-200/50 dark:border-purple-800/50 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-purple-300/20 dark:bg-purple-600/10 rounded-full blur-2xl pointer-events-none"></div>
              <CardContent className="p-6 relative">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-3 rounded-soft bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg">
                    <Trophy className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex items-center gap-1">
                    {stats.levelTrend === 'up' && <ArrowUpRight className="h-5 w-5 text-green-500" />}
                    {stats.levelTrend === 'down' && <ArrowDownRight className="h-5 w-5 text-red-500" />}
                    {stats.levelTrend === 'stable' && <Minus className="h-5 w-5 text-yellow-500" />}
                    <Star className="h-5 w-5 text-yellow-500" />
                  </div>
                </div>
                <div className="text-5xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 bg-clip-text text-transparent mb-1">
                  Level {stats.currentLevel}
                </div>
                <div className="text-sm text-purple-700 dark:text-purple-300 font-medium mb-4">
                  {LEVEL_NAMES[stats.currentLevel] || 'Scholar'}
                </div>

                {/* XP Progress */}
                <div className="mb-2">
                  <div className="flex justify-between text-xs text-purple-600 dark:text-purple-400 mb-1">
                    <span>{stats.totalXP.toLocaleString()} XP</span>
                    <span>{stats.nextMilestoneXP.toLocaleString()} XP</span>
                  </div>
                  <div className="w-full bg-purple-200 dark:bg-purple-800 rounded-full h-3 shadow-inner">
                    <div
                      className="bg-gradient-to-r from-purple-500 to-pink-500 h-3 rounded-full transition-all duration-700 relative overflow-hidden"
                      style={{ width: `${xpProgress}%` }}
                    >
                      <div className="absolute inset-0 bg-white/20 animate-shimmer"></div>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-purple-600 dark:text-purple-400 text-center">
                  {xpRemaining > 0
                    ? `${xpRemaining.toLocaleString()} XP to next milestone`
                    : 'Milestone reached!'}
                </p>

                {/* Level context */}
                <div className="mt-3 p-2 bg-purple-100/50 dark:bg-purple-900/30 rounded-lg">
                  <p className="text-[10px] text-purple-600 dark:text-purple-400 text-center leading-relaxed">
                    {stats.levelTrend === 'up'
                      ? 'Great performance! Your level increased.'
                      : stats.levelTrend === 'down'
                      ? 'Level adjusted. Score 80%+ consistently to level up!'
                      : stats.currentLevel >= 5
                      ? 'Max level reached! Maintain your excellence.'
                      : 'Score 80%+ on 3 consecutive quizzes to level up'}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Quizzes + Avg Score mini row */}
            <div className="grid grid-cols-2 gap-4">
              <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border-blue-200/50 dark:border-blue-800/50">
                <CardContent className="p-4 text-center">
                  <Brain className="h-6 w-6 text-blue-500 mx-auto mb-1" />
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.totalQuizzes}</div>
                  <div className="text-xs text-blue-600 dark:text-blue-400">
                    Quiz{stats.totalQuizzes !== 1 ? 'zes' : ''} Done
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200/50 dark:border-green-800/50">
                <CardContent className="p-4 text-center">
                  <Target className="h-6 w-6 text-green-500 mx-auto mb-1" />
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.averageScore}%</div>
                  <div className="text-xs text-green-600 dark:text-green-400">Avg Score</div>
                </CardContent>
              </Card>
            </div>

            {/* Streak Card */}
            <Card className="bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-900/20 dark:to-red-900/20 border-orange-200/50 dark:border-orange-800/50">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 rounded-soft bg-gradient-to-br from-orange-500 to-red-500 shadow-lg">
                  <Flame className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                    {stats.currentStreak} day{stats.currentStreak !== 1 ? 's' : ''}
                  </div>
                  <div className="text-xs text-orange-600 dark:text-orange-400">
                    Current Streak
                    {stats.longestStreak > 0 && (
                      <span className="ml-1 text-neutral-400">| Best: {stats.longestStreak}</span>
                    )}
                  </div>
                </div>
                {stats.currentStreak >= 7 && (
                  <div className="text-2xl">
                    <Flame className="h-6 w-6 text-orange-500 animate-pulse" />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* AI Insights Card */}
            {mlInsights && (
              <Card className="bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-900/20 dark:to-indigo-900/20 border-violet-200/50 dark:border-violet-800/50 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-900/40">
                      <Brain className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <p className="text-xs font-bold text-violet-700 dark:text-violet-300">AI Insights</p>
                  </div>
                  <div className="space-y-2.5">
                    {mlInsights.profile?.persona && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Persona</span>
                        <span className="text-[11px] font-bold text-neutral-900 dark:text-neutral-50 capitalize">
                          {mlInsights.profile.persona === 'consistent_learner' ? '🎯' : mlInsights.profile.persona === 'at_risk' ? '⚠️' : mlInsights.profile.persona === 'explorer' ? '🧭' : mlInsights.profile.persona === 'cramming_learner' ? '⚡' : '📊'}{' '}
                          {mlInsights.profile.persona.replace(/_/g, ' ')}
                        </span>
                      </div>
                    )}
                    {mlInsights.profile?.engagementState && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Engagement</span>
                        <span className={`text-[11px] font-bold capitalize ${
                          mlInsights.profile.engagementState === 'highly_engaged' ? 'text-green-600 dark:text-green-400' :
                          mlInsights.profile.engagementState === 'active' ? 'text-blue-600 dark:text-blue-400' :
                          'text-yellow-600 dark:text-yellow-400'
                        }`}>
                          {mlInsights.profile.engagementState.replace(/_/g, ' ')}
                        </span>
                      </div>
                    )}
                    {mlInsights.forecast?.trend && (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Trend</span>
                        <span className={`text-[11px] font-bold capitalize flex items-center gap-1 ${
                          mlInsights.forecast.trend === 'improving' ? 'text-green-600 dark:text-green-400' :
                          mlInsights.forecast.trend === 'declining' ? 'text-red-600 dark:text-red-400' :
                          'text-neutral-600 dark:text-neutral-400'
                        }`}>
                          {mlInsights.forecast.trend === 'improving' ? '↑' : mlInsights.forecast.trend === 'declining' ? '↓' : '→'}
                          {mlInsights.forecast.trend}
                        </span>
                      </div>
                    )}
                    {typeof mlInsights.profile?.riskScore === 'number' && mlInsights.profile.riskScore > 30 && (
                      <div className="mt-2 p-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                        <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                          ⚠️ Risk score: {Math.round(mlInsights.profile.riskScore)}% — Stay consistent to improve!
                        </p>
                      </div>
                    )}
                    {mlInsights.weakTopics?.length > 0 && (
                      <div className="mt-1">
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Focus areas:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {mlInsights.weakTopics.slice(0, 3).map((wt, i) => (
                            <span key={i} className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${
                              wt.severity === 'critical' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
                              'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300'
                            }`}>
                              {wt.topic}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => navigate('/analytics')}
                    className="mt-3 w-full text-[11px] text-center text-violet-600 dark:text-violet-400 hover:text-violet-700 font-medium flex items-center justify-center gap-1 transition-colors"
                  >
                    View Full Analytics <ChevronRight className="h-3 w-3" />
                  </button>
                </CardContent>
              </Card>
            )}

            {/* Motivational tip card */}
            <Card className="bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-900/20 dark:to-cyan-900/20 border-teal-200/50 dark:border-teal-800/50">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-teal-100 dark:bg-teal-900/40 shrink-0">
                    <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-teal-700 dark:text-teal-300 mb-1">Daily Tip</p>
                    <p className="text-xs text-teal-700 dark:text-teal-300 leading-relaxed">
                      {stats.isNewStudent
                        ? 'Start with an easy quiz to find your level. Consistency is key!'
                        : stats.averageScore < 50
                        ? 'Consistency beats intensity. Even one quiz a day builds knowledge.'
                        : stats.averageScore < 70
                        ? "You're making progress! Review wrong answers to jump to the next level."
                        : stats.currentStreak >= 7
                        ? 'Amazing streak! Try harder difficulty to unlock your full potential.'
                        : 'Outstanding work! Challenge yourself with hard-difficulty quizzes.'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ===== ROW 2: QUICK ACTIONS ===== */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
            <Rocket className="h-5 w-5 text-primary-600 dark:text-primary-400" />
            Quick Actions
          </h2>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
            {[
              { icon: <Brain className="h-5 w-5" />,    label: 'Quiz',          path: '/quiz',                    color: 'blue' },
              { icon: <Target className="h-5 w-5" />,   label: 'Learning Path', path: '/learning-path',           color: 'purple' },
              { icon: <Calendar className="h-5 w-5" />, label: 'Reviews',       path: '/reviews',                 color: 'orange', badge: stats.upcomingReviews || 0 },
              { icon: <Users className="h-5 w-5" />,    label: 'Study Groups',  path: '/study-groups',            color: 'green' },
              { icon: <Sparkles className="h-5 w-5" />, label: 'Resources',     path: '/content-recommendations', color: 'pink' },
              { icon: <Award className="h-5 w-5" />,    label: 'Progress',      path: '/progress-reports',        color: 'yellow' },
              { icon: <BarChart3 className="h-5 w-5" />,label: 'Analytics',     path: '/analytics',               color: 'cyan' },
              { icon: <BookOpen className="h-5 w-5" />, label: 'Learning',      path: '/learning',                color: 'indigo' },
            ].map(({ icon, label, path, color, badge }) => (
              <button
                key={path}
                onClick={() => navigate(path)}
                className="relative flex flex-col items-center gap-2 p-3 rounded-xl border transition-all duration-200 hover:scale-105 hover:shadow-md bg-white dark:bg-neutral-800 border-neutral-200/60 dark:border-neutral-700/60 group"
              >
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-4 w-4 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold animate-pulse">
                    {badge}
                  </span>
                )}
                <div className={`p-2 rounded-lg transition-colors ${
                  color === 'blue'   ? 'bg-blue-100   dark:bg-blue-900/40   text-blue-600   dark:text-blue-400   group-hover:bg-blue-200'   :
                  color === 'purple' ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 group-hover:bg-purple-200' :
                  color === 'orange' ? 'bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400 group-hover:bg-orange-200' :
                  color === 'green'  ? 'bg-green-100  dark:bg-green-900/40  text-green-600  dark:text-green-400  group-hover:bg-green-200'  :
                  color === 'pink'   ? 'bg-pink-100   dark:bg-pink-900/40   text-pink-600   dark:text-pink-400   group-hover:bg-pink-200'   :
                  color === 'yellow' ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400 group-hover:bg-yellow-200' :
                  color === 'cyan'   ? 'bg-cyan-100   dark:bg-cyan-900/40   text-cyan-600   dark:text-cyan-400   group-hover:bg-cyan-200'   :
                                       'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-200'
                }`}>
                  {icon}
                </div>
                <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300 text-center leading-tight">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ===== ROW 3: RECENT ACTIVITY + TOPIC PERFORMANCE ===== */}
        <div className="grid lg:grid-cols-3 gap-6">

          {/* Recent Activity (2 cols) */}
          <div className="lg:col-span-2">
            <Card className="shadow-lg h-full">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                    Recent Quiz Activity
                  </CardTitle>
                  {stats.totalQuizzes > 0 && (
                    <button
                      onClick={() => navigate('/analytics')}
                      className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 font-medium flex items-center gap-1 transition-all"
                    >
                      View All <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {stats.recentQuizzes.length === 0 ? (
                  <div className="text-center py-10">
                    <Brain className="h-16 w-16 text-primary-300 dark:text-primary-700 mx-auto mb-4" />
                    <p className="text-neutral-600 dark:text-neutral-400 font-medium mb-2">No quizzes yet</p>
                    <p className="text-sm text-neutral-500 mb-5">Take your first quiz to see your activity here.</p>
                    <button
                      onClick={() => navigate('/quiz-selection')}
                      className="bg-gradient-to-r from-primary-500 to-accent-500 text-white px-6 py-3 rounded-xl font-medium transition-all shadow hover:shadow-lg hover:scale-105"
                    >
                      Take Your First Quiz
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {stats.recentQuizzes.map((quiz, idx) => (
                      <ActivityItem key={idx} quiz={quiz} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* RIGHT: Topic Performance + Learning Paths */}
          <div className="flex flex-col gap-5">

            {/* Topic Performance */}
            <Card className="shadow-lg flex-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                  Topic Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(stats.topicPerformance).length === 0 ? (
                  <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center py-4">
                    Complete quizzes to see your topic breakdown.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(stats.topicPerformance)
                      .sort((a, b) => b[1].avgScore - a[1].avgScore)
                      .slice(0, 5)
                      .map(([topic, data]) => (
                        <div key={topic}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="font-medium text-neutral-700 dark:text-neutral-300 truncate mr-2">{topic}</span>
                            <span className={`font-bold shrink-0 ${
                              data.avgScore >= 80 ? 'text-green-600 dark:text-green-400' :
                              data.avgScore >= 60 ? 'text-blue-600  dark:text-blue-400'  :
                                                    'text-orange-600 dark:text-orange-400'
                            }`}>{data.avgScore}%</span>
                          </div>
                          <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all duration-700 ${
                                data.avgScore >= 80 ? 'bg-gradient-to-r from-green-400 to-emerald-500' :
                                data.avgScore >= 60 ? 'bg-gradient-to-r from-blue-400 to-cyan-500'    :
                                                      'bg-gradient-to-r from-orange-400 to-red-500'
                              }`}
                              style={{ width: `${data.avgScore}%` }}
                            ></div>
                          </div>
                          <p className="text-xs text-neutral-400 mt-0.5">
                            {data.attempts} attempt{data.attempts !== 1 ? 's' : ''}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Active Learning Paths */}
            <Card className="bg-gradient-to-br from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 border-primary-200/50 dark:border-primary-800/50 shadow-md">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-soft bg-gradient-to-br from-primary-500 to-accent-500 shadow-lg">
                  <Target className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">Learning Paths</div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    {stats.activePaths > 0
                      ? `${stats.activePaths} path${stats.activePaths !== 1 ? 's' : ''} in progress`
                      : 'Start your first learning path'}
                  </div>
                </div>
                <button
                  onClick={() => navigate('/learning-path')}
                  className="shrink-0 text-xs bg-white dark:bg-neutral-800 border border-primary-200 dark:border-primary-700 text-primary-600 dark:text-primary-400 px-3 py-1.5 rounded-lg font-medium hover:bg-primary-50 dark:hover:bg-primary-900/30 transition-colors"
                >
                  View &rarr;
                </button>
              </CardContent>
            </Card>
          </div>
        </div>

      </div>
    </div>
  )
}

// ========== ACTIVITY ITEM COMPONENT ==========
function ActivityItem({ quiz }) {
  if (!quiz) return null

  // quiz.score is already a percentage (0-100)
  // quiz.correctCount / quiz.totalQuestions are the raw numbers
  const percentage = quiz.score || 0
  const correct = quiz.correctCount || 0
  const total = quiz.totalQuestions || 0

  return (
    <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-neutral-50 to-neutral-100 dark:from-neutral-800/50 dark:to-neutral-800/30 rounded-soft hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]">
      <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center shadow-lg ${
        percentage >= 80 ? 'bg-gradient-to-br from-green-400 to-emerald-500' :
        percentage >= 60 ? 'bg-gradient-to-br from-blue-400 to-cyan-500' :
        percentage >= 40 ? 'bg-gradient-to-br from-yellow-400 to-orange-500' :
        'bg-gradient-to-br from-red-400 to-rose-500'
      }`}>
        {percentage >= 80
          ? <CheckCircle2 className="h-5 w-5 text-white" />
          : percentage >= 60
          ? <Brain className="h-5 w-5 text-white" />
          : <AlertTriangle className="h-5 w-5 text-white" />
        }
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-neutral-900 dark:text-neutral-50 text-sm truncate mb-0.5">
          {quiz.topic || 'Unknown Topic'}
        </div>
        <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-2 flex-wrap">
          {total > 0 && (
            <span>{correct}/{total} correct</span>
          )}
          <span className={`font-bold ${
            percentage >= 80 ? 'text-green-600 dark:text-green-400' :
            percentage >= 60 ? 'text-blue-600  dark:text-blue-400'  :
            percentage >= 40 ? 'text-yellow-600 dark:text-yellow-400' :
            'text-red-600 dark:text-red-400'
          }`}>
            {percentage}%
          </span>
          {quiz.difficulty && (
            <span className="px-1.5 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-700 text-[10px] font-medium">
              {quiz.difficulty}
            </span>
          )}
        </div>
      </div>
      <div className="text-xs text-neutral-500 dark:text-neutral-400 flex-shrink-0 font-medium">
        {quiz.date ? new Date(quiz.date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric'
        }) : 'Recently'}
      </div>
    </div>
  )
}
