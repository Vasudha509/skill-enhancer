import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import SkillAssessment from '../components/SkillAssessment'
import { 
  Target, 
  BookOpen, 
  CheckCircle, 
  Circle, 
  TrendingUp, 
  Loader, 
  AlertCircle,
  Sparkles,
  ArrowRight,
  Trophy,
  Clock
} from 'lucide-react'

export default function LearningPathPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [paths, setPaths] = useState([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newPath, setNewPath] = useState({
    goal: '',
    currentLevel: 'beginner'
  })

  useEffect(() => {
    fetchPaths()
  }, [])

  const fetchPaths = async () => {
    try {
      setLoading(true)
      console.log('🎯 Fetching learning paths for:', user.studentId)
      
      const response = await api.get(`/api/learning-path/student/${user.studentId}`)
      
      console.log('✅ Paths response:', response.data)
      setPaths(response.data.paths || [])
    } catch (error) {
      console.error('❌ Error fetching paths:', error)
    } finally {
      setLoading(false)
    }
  }

  // ✅ UPDATE THIS FUNCTION
  const createLearningPath = async () => {
    if (!newPath.goal.trim()) {
      toast.success('Please enter a learning goal')
      return
    }

    try {
      setLoading(true)
      console.log('🚀 Creating learning path:', newPath)

      const response = await api.post('/api/learning-path/create', {
        studentId: user.studentId,
        goal: newPath.goal,
        currentLevel: newPath.currentLevel
      })

      console.log('✅ Path created:', response.data)

      if (response.data.ok) {
        toast.success('✅ Learning path created successfully!')
        setShowCreateModal(false)
        setNewPath({ goal: '', currentLevel: 'beginner' })
        fetchPaths() // Refresh paths
      } else {
        toast.success('Failed to create path: ' + response.data.error)
      }
    } catch (error) {
      console.error('❌ Error creating path:', error)
      toast.success('Error creating learning path. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ✅ ADD THIS FUNCTION
  const completeTopic = async (pathId, topic) => {
    try {
      console.log('✅ Marking topic complete:', { pathId, topic })
      
      const response = await api.post('/api/learning-path/complete-topic', {
        studentId: user.studentId,
        pathId,
        topic
      })

      if (response.data.ok) {
        console.log('✅ Topic completed')
        fetchPaths() // Refresh to show updated progress
      }
    } catch (error) {
      console.error('❌ Error completing topic:', error)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              Learning Paths 🎯
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              AI-powered personalized learning roadmaps
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-6 py-3 rounded-soft font-medium shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
          >
            Create New Path
          </button>
        </div>

        {/* Paths Grid */}
        {loading && paths.length === 0 ? (
          <div className="text-center py-12">
            <Loader className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">Loading paths...</p>
          </div>
        ) : paths.length === 0 ? (
          <div className="text-center py-20">
            <Target className="h-20 w-20 text-primary-400 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              No Learning Paths Yet
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400 mb-8">
              Create your first AI-generated learning path to get started!
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-8 py-4 rounded-soft font-medium shadow-lg hover:shadow-xl transition-all"
            >
              Create Your First Path 🚀
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paths.map((path) => (
              <PathCard 
                key={path.id} 
                path={path} 
                onCompleteTopic={completeTopic}
              />
            ))}
          </div>
        )}

        {/* Create Modal */}
        {showCreateModal && (
          <CreatePathModal
            newPath={newPath}
            setNewPath={setNewPath}
            onClose={() => setShowCreateModal(false)}
            onCreate={createLearningPath}
            loading={loading}
          />
        )}
      </div>
    </div>
  )
}

// ✅ Path Card Component
function PathCard({ path, onCompleteTopic }) {
  const navigate = useNavigate()
  const progress = path.progress || 0

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-xl transition-all p-6 border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-2">
            {path.goal}
          </h3>
          <span className="text-xs px-3 py-1 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300">
            {path.currentLevel}
          </span>
        </div>
        <Target className="h-8 w-8 text-primary-600" />
      </div>

      {/* Progress */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="text-neutral-600 dark:text-neutral-400">Progress</span>
          <span className="font-bold text-primary-600">{progress}%</span>
        </div>
        <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-primary-600 to-accent-600 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between text-sm text-neutral-600 dark:text-neutral-400 mb-4">
        <span>{path.completedSteps || 0}/{path.totalSteps || 0} steps</span>
        <span className={`px-2 py-1 rounded ${
          path.status === 'completed' 
            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
            : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
        }`}>
          {path.status || 'active'}
        </span>
      </div>

      <button
        onClick={() => navigate(`/learning-path/${path.id}`)}
        className="w-full bg-primary-600 hover:bg-primary-700 text-white py-2 rounded-soft font-medium transition-all"
      >
        Continue Learning
      </button>
    </div>
  )
}

// ✅ Create Modal Component
function CreatePathModal({ newPath, setNewPath, onClose, onCreate, loading }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl max-w-md w-full p-6">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6">
          Create Learning Path
        </h2>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Learning Goal
            </label>
            <input
              type="text"
              value={newPath.goal}
              onChange={(e) => setNewPath({ ...newPath, goal: e.target.value })}
              placeholder="e.g., Master Python Programming"
              className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Current Level
            </label>
            <select
              value={newPath.currentLevel}
              onChange={(e) => setNewPath({ ...newPath, currentLevel: e.target.value })}
              className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 rounded-soft font-medium transition-all"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={onCreate}
            disabled={loading || !newPath.goal.trim()}
            className="flex-1 px-4 py-2 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white rounded-soft font-medium transition-all disabled:cursor-not-allowed"
          >
            {loading ? 'Creating...' : 'Create Path'}
          </button>
        </div>
      </div>
    </div>
  )
}