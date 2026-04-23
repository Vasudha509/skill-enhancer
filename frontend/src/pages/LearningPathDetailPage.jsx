import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'
import {
  Target,
  BookOpen,
  CheckCircle,
  Circle,
  TrendingUp,
  ArrowLeft,
  Trophy,
  Clock,
  Sparkles,
  Zap,
  Loader,
  ChevronRight,
  Award,
  Brain
} from 'lucide-react'

export default function LearningPathDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  
  const [path, setPath] = useState(null)
  const [loading, setLoading] = useState(true)
  const [completingTopic, setCompletingTopic] = useState(null)

  useEffect(() => {
    if (user?.studentId && id) {
      fetchPathDetails()
    }
  }, [user, id])

  const fetchPathDetails = async () => {
    try {
      setLoading(true)
      console.log('🎯 Fetching path details for:', id)

      const response = await api.get(
        `/api/learning-path/path/${id}` // ✅ Use /path/ prefix
      )

      console.log('📦 Response:', response.data)

      if (response.data.ok && response.data.path) {
        setPath(response.data.path)
        console.log('✅ Path loaded:', response.data.path)
      }
    } catch (err) {
      console.error('❌ Error fetching path:', err)
      console.error('❌ Error response:', err.response?.data)
    } finally {
      setLoading(false)
    }
  }

  const markTopicComplete = async (topicIndex) => {
    try {
      setCompletingTopic(topicIndex)
      const topicName = path.topics[topicIndex].name
      
      console.log('✅ Marking topic complete:', topicName)
      console.log('📍 Path ID:', id)
      console.log('📍 Student ID:', user.studentId)

      const response = await api.post(
        '/api/learning-path/complete-topic',
        {
          studentId: user.studentId,
          pathId: id,
          topicName // ✅ Send topicName instead of topicIndex
        }
      )

      console.log('📦 Complete response:', response.data)

      if (response.data.ok) {
        // Update local state
        setPath(prev => ({
          ...prev,
          topics: prev.topics.map((topic, idx) =>
            idx === topicIndex ? { ...topic, completed: true } : topic
          ),
          progress: response.data.progress,
          completedCount: (prev.completedCount || 0) + 1
        }))
        console.log('✅ Topic marked complete')
        
        // Optional: Show success toast/notification
        toast.error(`✅ "${topicName}" marked as complete! +50 XP earned!`)
      } else {
        console.log('❌ Failed to mark complete:', response.data.error)
        toast.success('Failed to mark topic as complete. Please try again.')
      }
    } catch (err) {
      console.error('❌ Error completing topic:', err)
      console.error('❌ Error response:', err.response?.data)
      toast.success('Error marking topic complete. Please check console.')
    } finally {
      setCompletingTopic(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400">Loading learning path...</p>
        </div>
      </div>
    )
  }

  if (!path) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <div className="p-6 bg-red-100 dark:bg-red-900/20 rounded-full inline-flex mb-4">
            <Target className="h-12 w-12 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
            Path Not Found
          </h2>
          <button
            onClick={() => navigate('/learning-path')}
            className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium transition-all"
          >
            Back to Learning Paths
          </button>
        </div>
      </div>
    )
  }

  const completedTopics = path.topics?.filter(t => t.completed).length || 0
  const totalTopics = path.topics?.length || 0
  const progressPercentage = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0
  const isCompleted = completedTopics === totalTopics && totalTopics > 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Back Button */}
        <button
          onClick={() => navigate('/learning-path')}
          className="mb-6 flex items-center gap-2 text-neutral-600 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          Back to Learning Paths
        </button>

        {/* Header */}
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 mb-8">
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl shadow-lg">
                  <Target className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
                    {path.goal || 'Learning Path'}
                  </h1>
                  {path.difficulty && (
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold mt-2 ${
                      path.difficulty === 'beginner' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                      path.difficulty === 'intermediate' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                      'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                    }`}>
                      {path.difficulty.toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
                    Progress
                  </span>
                  <span className="text-sm font-bold text-primary-600 dark:text-primary-400">
                    {completedTopics} / {totalTopics} topics
                  </span>
                </div>
                <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-primary-600 to-accent-600 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  {progressPercentage.toFixed(0)}% Complete
                </p>
              </div>
            </div>

            {/* Completion Badge */}
            {isCompleted && (
              <div className="ml-4">
                <div className="p-4 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl shadow-xl">
                  <Trophy className="h-12 w-12 text-white" />
                </div>
                <p className="text-xs font-bold text-yellow-600 dark:text-yellow-400 text-center mt-2">
                  COMPLETED!
                </p>
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-xl p-4 text-center border border-blue-200 dark:border-blue-800">
              <BookOpen className="h-6 w-6 text-blue-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">
                {totalTopics}
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">Topics</p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 rounded-xl p-4 text-center border border-green-200 dark:border-green-800">
              <CheckCircle className="h-6 w-6 text-green-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">
                {completedTopics}
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">Done</p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 rounded-xl p-4 text-center border border-purple-200 dark:border-purple-800">
              <Zap className="h-6 w-6 text-purple-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">
                +{completedTopics * 50}
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">XP Earned</p>
            </div>
          </div>
        </div>

        {/* Topics List */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
            <Brain className="h-6 w-6 text-primary-600" />
            Learning Topics
          </h2>

          {path.topics && path.topics.length > 0 ? (
            path.topics.map((topic, index) => (
              <TopicCard
                key={index}
                topic={topic}
                index={index}
                onComplete={() => markTopicComplete(index)}
                isCompleting={completingTopic === index}
              />
            ))
          ) : (
            <div className="text-center py-12 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg">
              <BookOpen className="h-16 w-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
              <p className="text-neutral-600 dark:text-neutral-400">
                No topics available in this path
              </p>
            </div>
          )}
        </div>

        {/* Completion Message */}
        {isCompleted && (
          <div className="mt-8 bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 rounded-2xl p-8 text-center border-2 border-yellow-300 dark:border-yellow-700">
            <div className="inline-flex p-4 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full mb-4">
              <Award className="h-12 w-12 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              🎉 Congratulations!
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400 mb-6">
              You've completed this learning path! Keep up the great work!
            </p>
            <button
              onClick={() => navigate('/learning-path')}
              className="px-8 py-3 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-xl"
            >
              Explore More Paths
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Topic Card Component
function TopicCard({ topic, index, onComplete, isCompleting }) {
  const [expanded, setExpanded] = useState(false)
  const navigate = useNavigate()

  const startLearning = () => {
    // Navigate to learning page with topic context
    navigate('/learning', {
      state: {
        topic: topic.name,
        fromPath: true,
        pathId: window.location.pathname.split('/').pop(),
        topicIndex: index
      }
    })
  }

  return (
    <div className={`bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border-2 transition-all ${
      topic.completed 
        ? 'border-green-500 dark:border-green-600' 
        : 'border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-700'
    }`}>
      <div className="p-6">
        <div className="flex items-start gap-4">
          {/* Number Badge */}
          <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg ${
            topic.completed
              ? 'bg-gradient-to-br from-green-500 to-green-600 text-white'
              : 'bg-gradient-to-br from-primary-500 to-accent-500 text-white'
          }`}>
            {topic.completed ? <CheckCircle className="h-6 w-6" /> : index + 1}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4 mb-2">
              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50">
                {topic.name || `Topic ${index + 1}`}
              </h3>
              
              {topic.completed && (
                <span className="flex-shrink-0 px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-bold">
                  ✓ COMPLETED
                </span>
              )}
            </div>

            {topic.description && (
              <p className="text-neutral-600 dark:text-neutral-400 mb-4">
                {topic.description}
              </p>
            )}

            {/* Estimated Time */}
            {topic.estimatedHours && (
              <div className="flex items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400 mb-4">
                <Clock className="h-4 w-4" />
                <span>Estimated: {topic.estimatedHours} hours</span>
              </div>
            )}

            {/* Resources */}
            {topic.resources && topic.resources.length > 0 && (
              <div className="mb-4">
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="flex items-center gap-2 text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 transition-colors"
                >
                  <Sparkles className="h-4 w-4" />
                  {expanded ? 'Hide' : 'View'} Resources ({topic.resources.length})
                  <ChevronRight className={`h-4 w-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                </button>

                {expanded && (
                  <div className="mt-3 space-y-2">
                    {topic.resources.map((resource, idx) => (
                      <a
                        key={idx}
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 bg-neutral-50 dark:bg-neutral-700/50 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-neutral-900 dark:text-neutral-50 group-hover:text-primary-600 dark:group-hover:text-primary-400">
                            {resource.title || `Resource ${idx + 1}`}
                          </span>
                          <ChevronRight className="h-4 w-4 text-neutral-400 group-hover:text-primary-600" />
                        </div>
                        {resource.type && (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400">
                            {resource.type}
                          </span>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ✅ NEW: Action Buttons */}
            <div className="flex gap-3">
              {!topic.completed ? (
                <>
                  {/* Start Learning Button */}
                  <button
                    onClick={startLearning}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white rounded-xl font-medium transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
                  >
                    <BookOpen className="h-4 w-4" />
                    Start Learning
                  </button>

                  {/* Manual Complete (optional - for advanced users) */}
                  <button
                    onClick={onComplete}
                    disabled={isCompleting}
                    className="px-4 py-3 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl font-medium transition-all disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    title="Mark as complete without learning (not recommended)"
                  >
                    {isCompleting ? (
                      <Loader className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle className="h-4 w-4" />
                    )}
                  </button>
                </>
              ) : (
                /* Already Completed - Review Button */
                <button
                  onClick={startLearning}
                  className="flex-1 px-6 py-3 bg-green-100 dark:bg-green-900/30 hover:bg-green-200 dark:hover:bg-green-900/50 text-green-700 dark:text-green-400 rounded-xl font-medium transition-all flex items-center justify-center gap-2"
                >
                  <BookOpen className="h-4 w-4" />
                  Review Topic
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}