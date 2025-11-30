import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import {
  RefreshCw,
  Calendar,
  Clock,
  Brain,
  Target,
  TrendingUp,
  CheckCircle,
  AlertCircle,
  Zap,
  BookOpen,
  ArrowRight,
  Flame,
  Loader2,
  Play,
  Award
} from 'lucide-react'

export default function ReviewDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [reviewData, setReviewData] = useState({
    dueToday: [],
    upcoming: [],
    completed: [],
    stats: null
  })

  useEffect(() => {
    if (user?.studentId) {
      fetchReviewData()
    }
  }, [user])

  const fetchReviewData = async () => {
    try {
      setLoading(true)
      console.log('🧠 Fetching review schedule...')

      const response = await axios.get(
        `http://localhost:3001/api/spaced-repetition/schedule/${user.studentId}`
      )

      if (response.data.ok) {
        setReviewData({
          dueToday: response.data.dueToday || [],
          upcoming: response.data.upcoming || [],
          completed: response.data.completed || [],
          stats: response.data.stats || null
        })
        console.log('✅ Review data loaded:', {
          dueToday: response.data.dueToday?.length || 0,
          upcoming: response.data.upcoming?.length || 0
        })
      }

    } catch (err) {
      console.error('❌ Error fetching review data:', err)
    } finally {
      setLoading(false)
    }
  }

  const startReview = async (reviewId) => {
    try {
      console.log('🎯 Starting review:', reviewId)
      
      const response = await axios.get(
        `http://localhost:3001/api/spaced-repetition/review/${reviewId}`
      )

      if (response.data.ok && response.data.quiz) {
        // Navigate to quiz page with review quiz
        navigate('/quiz', { 
          state: { 
            quiz: response.data.quiz,
            isReview: true,
            reviewId: reviewId
          } 
        })
      } else {
        alert('Failed to load review quiz')
      }

    } catch (err) {
      console.error('❌ Error starting review:', err)
      alert('Error loading review. Please try again.')
    }
  }

  const completeReview = async (reviewId, quality) => {
    try {
      console.log('✅ Completing review:', reviewId, 'Quality:', quality)

      const response = await axios.post(
        'http://localhost:3001/api/spaced-repetition/complete',
        {
          reviewId,
          studentId: user.studentId,
          quality // 1-5 rating
        }
      )

      if (response.data.ok) {
        console.log('✅ Review completed, next review:', response.data.nextReview)
        fetchReviewData() // Refresh
      }

    } catch (err) {
      console.error('❌ Error completing review:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400">Loading review schedule...</p>
        </div>
      </div>
    )
  }

  const { dueToday, upcoming, completed, stats } = reviewData

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
            <Brain className="h-10 w-10 text-primary-600" />
            Spaced Repetition Review
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400">
            Smart scheduling to maximize long-term retention
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <StatCard
            icon={AlertCircle}
            label="Due Today"
            value={dueToday.length}
            color="red"
            urgent={true}
          />
          <StatCard
            icon={Calendar}
            label="Upcoming"
            value={upcoming.length}
            color="blue"
          />
          <StatCard
            icon={CheckCircle}
            label="Completed Today"
            value={completed.filter(r => {
              const today = new Date().toDateString()
              return new Date(r.completedAt).toDateString() === today
            }).length}
            color="green"
          />
          <StatCard
            icon={Flame}
            label="Review Streak"
            value={`${stats?.reviewStreak || 0} days`}
            color="orange"
          />
        </div>

        {/* Progress Card */}
        {stats && (
          <div className="bg-gradient-to-r from-primary-600 to-accent-600 rounded-2xl shadow-2xl p-6 mb-8 text-white">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-primary-100 mb-1">Retention Rate</p>
                <p className="text-4xl font-bold">{stats.retentionRate || 0}%</p>
              </div>
              <div className="text-right">
                <p className="text-primary-100 mb-1">Total Reviews</p>
                <p className="text-3xl font-bold">{stats.totalReviews || 0}</p>
              </div>
            </div>

            <div className="w-full bg-primary-400/30 rounded-full h-3 mb-4">
              <div
                className="bg-gradient-to-r from-green-300 to-green-500 h-3 rounded-full transition-all duration-500"
                style={{ width: `${stats.retentionRate || 0}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-primary-400/30">
              <div className="text-center">
                <TrendingUp className="h-5 w-5 mx-auto mb-1 text-primary-100" />
                <p className="text-xs text-primary-100 mb-1">Mastered</p>
                <p className="text-lg font-bold">{stats.masteredTopics || 0}</p>
              </div>
              <div className="text-center">
                <Target className="h-5 w-5 mx-auto mb-1 text-primary-100" />
                <p className="text-xs text-primary-100 mb-1">In Progress</p>
                <p className="text-lg font-bold">{stats.inProgressTopics || 0}</p>
              </div>
              <div className="text-center">
                <BookOpen className="h-5 w-5 mx-auto mb-1 text-primary-100" />
                <p className="text-xs text-primary-100 mb-1">New</p>
                <p className="text-lg font-bold">{stats.newTopics || 0}</p>
              </div>
            </div>
          </div>
        )}

        {/* Due Today Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 flex items-center gap-2">
              <AlertCircle className="h-6 w-6 text-red-500" />
              Due Today ({dueToday.length})
            </h2>
          </div>

          {dueToday.length === 0 ? (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl p-8 text-center border-2 border-green-200 dark:border-green-800">
              <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-green-900 dark:text-green-300 mb-2">
                All Caught Up! 🎉
              </h3>
              <p className="text-green-700 dark:text-green-400">
                You've completed all reviews for today. Great work!
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {dueToday.map((review) => (
                <ReviewCard
                  key={review.reviewId}
                  review={review}
                  isDue={true}
                  onStart={startReview}
                />
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Reviews */}
        {upcoming.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
              <Calendar className="h-6 w-6 text-primary-600" />
              Upcoming Reviews ({upcoming.length})
            </h2>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcoming.slice(0, 6).map((review) => (
                <ReviewCard
                  key={review.reviewId}
                  review={review}
                  isDue={false}
                  onStart={startReview}
                />
              ))}
            </div>
          </div>
        )}

        {/* Completed Today */}
        {completed.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
              <CheckCircle className="h-6 w-6 text-green-500" />
              Completed Today ({completed.filter(r => {
                const today = new Date().toDateString()
                return new Date(r.completedAt).toDateString() === today
              }).length})
            </h2>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {completed
                .filter(r => {
                  const today = new Date().toDateString()
                  return new Date(r.completedAt).toDateString() === today
                })
                .map((review) => (
                  <CompletedReviewCard
                    key={review.reviewId}
                    review={review}
                  />
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Stat Card Component
function StatCard({ icon: IconComponent, label, value, color, urgent }) {
  const colors = {
    red: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
    blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    green: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    orange: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400'
  }

  return (
    <div className={`bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border-2 ${
      urgent ? 'border-red-500 ring-2 ring-red-500/20 animate-pulse' : 'border-neutral-200 dark:border-neutral-700'
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-1">{label}</p>
          <p className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${colors[color]}`}>
          <IconComponent className="h-8 w-8" />
        </div>
      </div>
    </div>
  )
}

// Review Card Component
function ReviewCard({ review, isDue, onStart }) {
  const getTimeUntilDue = () => {
    const now = new Date()
    const dueDate = new Date(review.nextReview)
    const diff = dueDate - now
    
    if (diff < 0) return 'Overdue'
    
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const days = Math.floor(hours / 24)
    
    if (days > 0) return `In ${days} day${days > 1 ? 's' : ''}`
    if (hours > 0) return `In ${hours} hour${hours > 1 ? 's' : ''}`
    return 'Due soon'
  }

  const getDifficultyColor = () => {
    switch (review.difficulty?.toLowerCase()) {
      case 'easy':
        return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
      case 'medium':
        return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
      case 'hard':
        return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
      default:
        return 'bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
    }
  }

  return (
    <div className={`bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-xl transition-all p-6 border-2 ${
      isDue ? 'border-red-500 ring-2 ring-red-500/20' : 'border-neutral-200 dark:border-neutral-700'
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="font-bold text-lg text-neutral-900 dark:text-neutral-50 mb-2">
            {review.topic || 'Review Topic'}
          </h3>
          <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${getDifficultyColor()}`}>
            {review.difficulty || 'Medium'}
          </span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-4 p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-xl">
        <div className="text-center">
          <RefreshCw className="h-4 w-4 mx-auto mb-1 text-primary-600" />
          <div className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
            {review.repetitionCount || 0}
          </div>
          <div className="text-xs text-neutral-600 dark:text-neutral-400">Reviews</div>
        </div>
        <div className="text-center">
          <Award className="h-4 w-4 mx-auto mb-1 text-yellow-500" />
          <div className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
            {review.easinessFactor || 2.5}
          </div>
          <div className="text-xs text-neutral-600 dark:text-neutral-400">Ease</div>
        </div>
      </div>

      {/* Time */}
      <div className="flex items-center gap-2 mb-4 text-sm">
        <Clock className={`h-4 w-4 ${isDue ? 'text-red-500' : 'text-neutral-500'}`} />
        <span className={isDue ? 'text-red-600 dark:text-red-400 font-bold' : 'text-neutral-600 dark:text-neutral-400'}>
          {isDue ? 'Due Now!' : getTimeUntilDue()}
        </span>
      </div>

      {/* Action Button */}
      <button
        onClick={() => onStart(review.reviewId)}
        disabled={!isDue}
        className={`w-full py-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
          isDue
            ? 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white shadow-lg hover:shadow-xl'
            : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-500 dark:text-neutral-400 cursor-not-allowed'
        }`}
      >
        <Play className="h-4 w-4" />
        {isDue ? 'Start Review' : 'Not Due Yet'}
      </button>
    </div>
  )
}

// Completed Review Card Component
function CompletedReviewCard({ review }) {
  return (
    <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl shadow-lg p-6 border-2 border-green-200 dark:border-green-800">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="font-bold text-lg text-green-900 dark:text-green-300 mb-2">
            {review.topic || 'Review Topic'}
          </h3>
          <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CheckCircle className="h-4 w-4" />
            Completed
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 p-3 bg-white/50 dark:bg-neutral-800/50 rounded-xl">
        <div className="text-center">
          <div className="text-lg font-bold text-green-900 dark:text-green-300">
            {review.quality || 4}/5
          </div>
          <div className="text-xs text-green-700 dark:text-green-400">Quality</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-green-900 dark:text-green-300">
            {review.interval || 7}d
          </div>
          <div className="text-xs text-green-700 dark:text-green-400">Next in</div>
        </div>
      </div>
    </div>
  )
}