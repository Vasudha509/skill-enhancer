import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { 
  BookOpen, 
  Loader, 
  AlertCircle, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  CheckCircle, 
  Trophy,
  Target, // ✅ ADD THIS - Missing import!
  Brain // ADD THIS - For quiz navigation
} from 'lucide-react'

export default function LearningPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  
  // Get topic from learning path
  const pathContext = location.state
  const initialTopic = pathContext?.topic || ''
  
  const [topic, setTopic] = useState(initialTopic)
  const [difficulty, setDifficulty] = useState('beginner')
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showSuccess, setShowSuccess] = useState(false)

  // Auto-load topic from URL parameter
  useEffect(() => {
    const topicParam = searchParams.get('topic')
    const difficultyParam = searchParams.get('difficulty')
    
    if (topicParam) {
      setTopic(topicParam)
      if (difficultyParam) {
        setDifficulty(difficultyParam)
      }
      // Auto-generate content
      handleGenerateContent(topicParam, difficultyParam || 'beginner')
    }
  }, [searchParams])

  const handleGenerateContent = async (topicValue = topic, difficultyValue = difficulty) => {
    if (!topicValue.trim()) {
      setError('Please enter a topic')
      return
    }

    setLoading(true)
    setError('')
    setContent(null)

    try {
      const response = await api.post('/api/learning/generate', {
        topic: topicValue,
        difficulty: difficultyValue,
        studentId: user.studentId
      })

      if (response.data.ok) {
        setContent(response.data.content)
      } else {
        setError(response.data.error || 'Failed to generate content')
      }
    } catch (err) {
      console.error('Error generating content:', err)
      setError(err.response?.data?.error || 'Failed to generate learning content')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    handleGenerateContent()
  }

  const completeTopicAndReturn = async () => {
    if (!pathContext?.fromPath) {
      setShowSuccess(true)
      setTimeout(() => setShowSuccess(false), 3000)
      return
    }

    try {
      console.log('✅ Marking topic complete after learning:', pathContext.topic)
      
      const response = await api.post(
        '/api/learning-path/complete-topic',
        {
          studentId: user.studentId,
          pathId: pathContext.pathId,
          topicName: pathContext.topic
        }
      )

      if (response.data.ok) {
        setShowSuccess(true)
        
        setTimeout(() => {
          navigate(`/learning-path/${pathContext.pathId}`, {
            state: { completed: pathContext.topic }
          })
        }, 2000)
      }
    } catch (err) {
      console.error('❌ Error completing topic:', err)
      toast.success('Failed to mark topic complete')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Back button if from learning path */}
        {pathContext?.fromPath && (
          <button
            onClick={() => navigate(`/learning-path/${pathContext.pathId}`)}
            className="mb-4 flex items-center gap-2 text-neutral-600 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
            Back to Learning Path
          </button>
        )}

        {/* Topic context badge */}
        {pathContext?.fromPath && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-xl">
            <div className="flex items-center gap-3">
              <Target className="h-6 w-6 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-300">
                  Learning Path Topic
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-400">
                  Complete this lesson to mark it as done in your path
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2 flex items-center">
            <BookOpen className="h-8 w-8 mr-3 text-primary-600" />
            AI-Powered Learning
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Get personalized learning materials tailored to your needs
          </p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-400 text-red-700 dark:text-red-400 px-4 py-3 rounded flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        )}

        {/* Topic Input Form */}
        {!content && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="topic" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  What do you want to learn?
                </label>
                <input
                  id="topic"
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Python Functions, JavaScript Arrays, Machine Learning"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
                  disabled={pathContext?.fromPath} // ✅ Disable if from learning path
                />
              </div>

              <div>
                <label htmlFor="difficulty" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Difficulty Level
                </label>
                <select
                  id="difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary-600 text-white py-3 px-4 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
              >
                {loading ? (
                  <>
                    <Loader className="h-5 w-5 animate-spin" />
                    Generating Content...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Generate Learning Content
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Learning Content Display */}
        {content && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                {topic}
              </h2>
              <button
                onClick={() => {
                  setContent(null)
                  if (!pathContext?.fromPath) {
                    setTopic('')
                  }
                }}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                ← Back to Topics
              </button>
            </div>

            <div className="prose dark:prose-invert max-w-none">
              <div className="whitespace-pre-wrap text-gray-700 dark:text-gray-300 leading-relaxed">
                {content}
              </div>
            </div>

            {!pathContext?.fromPath && (
              <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => {
                    setContent(null)
                    setTopic('')
                  }}
                  className="bg-primary-600 text-white px-6 py-3 rounded-md hover:bg-primary-700 flex items-center gap-2 font-medium"
                >
                  Learn Another Topic
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* For quiz navigation - Add this new section */}
        {content && pathContext?.fromQuiz && (
          <div className="mt-8 p-6 bg-gradient-to-r from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 rounded-2xl border-2 border-primary-200 dark:border-primary-800">
            <div className="text-center">
              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
                Ready to Test Your Knowledge?
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 mb-6">
                You scored {pathContext.quizScore}% on this topic. Try again after learning!
              </p>
              <button
                onClick={() => navigate('/quiz-selection', { 
                  state: { 
                    topic, 
                    difficulty: pathContext.difficulty,
                    returnFromLearning: true
                  } 
                })}
                className="px-8 py-3 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 mx-auto"
              >
                <Brain className="h-5 w-5" />
                Retake Quiz on {topic}
              </button>
            </div>
          </div>
        )}

        {/* Completion button for learning path */}
        {content && pathContext?.fromPath && (
          <div className="mt-8 p-6 bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 rounded-2xl border-2 border-green-200 dark:border-green-800">
            <div className="text-center">
              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
                Finished Learning?
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 mb-6">
                Mark this topic as complete in your learning path
              </p>
              <button
                onClick={completeTopicAndReturn}
                className="px-8 py-3 bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 mx-auto"
              >
                <CheckCircle className="h-5 w-5" />
                Complete & Return to Path
              </button>
            </div>
          </div>
        )}

         {/* Success Modal */}
        {showSuccess && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-neutral-800 rounded-2xl p-8 max-w-md w-full text-center animate-bounce">
              <div className="inline-flex p-4 bg-gradient-to-br from-green-400 to-blue-500 rounded-full mb-4">
                <Trophy className="h-12 w-12 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
                🎉 Awesome Work!
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 mb-6">
                Topic marked as complete! +50 XP earned!
              </p>
              {pathContext?.fromPath && (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Returning to learning path...
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}