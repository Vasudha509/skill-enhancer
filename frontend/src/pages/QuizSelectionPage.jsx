import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import {
  Brain,
  Zap,
  Target,
  TrendingUp,
  BookOpen,
  Code,
  Database,
  Globe,
  Cpu,
  FileCode,
  Loader,
  ArrowRight,
  Sparkles
} from 'lucide-react'

export default function QuizSelectionPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [studentLevel, setStudentLevel] = useState(3)
  const [selectedTopic, setSelectedTopic] = useState('')
  const [customTopic, setCustomTopic] = useState('')
  const [selectedDifficulty, setSelectedDifficulty] = useState('medium')
  const [recentTopics, setRecentTopics] = useState([])

  useEffect(() => {
    if (user?.studentId) {
      fetchStudentData()
    }
  }, [user])

  const fetchStudentData = async () => {
    try {
      setLoading(true)

      // Fetch student level
      const levelResponse = await axios.get(
        `http://localhost:3001/api/gamification/student/${user.studentId}`
      )
      if (levelResponse.data.ok) {
        setStudentLevel(levelResponse.data.gamification.currentLevel || 3)
        
        // Auto-adjust difficulty based on level
        if (levelResponse.data.gamification.currentLevel >= 7) {
          setSelectedDifficulty('hard')
        } else if (levelResponse.data.gamification.currentLevel >= 4) {
          setSelectedDifficulty('medium')
        } else {
          setSelectedDifficulty('easy')
        }
      }

      // Fetch recent quiz topics
      const historyResponse = await axios.get(
        `http://localhost:3001/api/quiz/history/${user.studentId}`
      )
      if (historyResponse.data.ok) {
        const topics = [...new Set(historyResponse.data.history
          .slice(0, 10)
          .map(q => q.topic)
        )]
        setRecentTopics(topics.slice(0, 5))
      }

    } catch (err) {
      console.error('Error fetching student data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleStartQuiz = () => {
    const topic = customTopic.trim() || selectedTopic

    if (!topic) {
      alert('Please select or enter a topic')
      return
    }

    console.log('🎯 Starting quiz:', { topic, difficulty: selectedDifficulty, studentLevel })

    navigate('/quiz', {
      state: {
        topic,
        difficulty: selectedDifficulty,
        studentLevel
      }
    })
  }

  const popularTopics = [
    { name: 'Python', icon: Code, color: 'from-blue-500 to-cyan-500' },
    { name: 'JavaScript', icon: FileCode, color: 'from-yellow-500 to-orange-500' },
    { name: 'React', icon: Zap, color: 'from-cyan-500 to-blue-500' },
    { name: 'Data Structures', icon: Database, color: 'from-purple-500 to-pink-500' },
    { name: 'Algorithms', icon: Cpu, color: 'from-green-500 to-teal-500' },
    { name: 'Web Development', icon: Globe, color: 'from-pink-500 to-rose-500' }
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-12 w-12 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400">Loading quiz options...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex p-4 bg-gradient-to-br from-primary-500 to-accent-500 rounded-full mb-6">
            <Brain className="h-12 w-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-3">
            Start a New Quiz
          </h1>
          <p className="text-xl text-neutral-600 dark:text-neutral-400 mb-2">
            Choose a topic and test your knowledge
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-full text-sm font-medium">
            <Target className="h-4 w-4" />
            Your Level: {studentLevel}
          </div>
        </div>

        {/* Popular Topics */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-primary-600" />
            Popular Topics
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {popularTopics.map((topic) => (
              <button
                key={topic.name}
                onClick={() => {
                  setSelectedTopic(topic.name)
                  setCustomTopic('')
                }}
                className={`p-6 rounded-2xl border-2 transition-all ${
                  selectedTopic === topic.name
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 shadow-lg scale-105'
                    : 'border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600 hover:shadow-md'
                }`}
              >
                <div className={`inline-flex p-3 bg-gradient-to-br ${topic.color} rounded-xl mb-3`}>
                  <topic.icon className="h-6 w-6 text-white" />
                </div>
                <div className="font-bold text-neutral-900 dark:text-neutral-50 text-sm">
                  {topic.name}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Topics */}
        {recentTopics.length > 0 && (
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-primary-600" />
              Your Recent Topics
            </h2>
            <div className="flex flex-wrap gap-3">
              {recentTopics.map((topic, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setSelectedTopic(topic)
                    setCustomTopic('')
                  }}
                  className={`px-6 py-3 rounded-xl border-2 transition-all font-medium ${
                    selectedTopic === topic
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-600'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-primary-300'
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Custom Topic Input */}
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 border border-neutral-200 dark:border-neutral-700 mb-8">
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6">
            Or Enter Custom Topic
          </h2>
          
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Topic Name
              </label>
              <input
                type="text"
                value={customTopic}
                onChange={(e) => {
                  setCustomTopic(e.target.value)
                  if (e.target.value.trim()) {
                    setSelectedTopic('')
                  }
                }}
                placeholder="e.g., Machine Learning, TypeScript, CSS Grid..."
                className="w-full px-4 py-3 bg-neutral-50 dark:bg-neutral-900 border-2 border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:border-primary-500 dark:text-white text-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Difficulty Level
              </label>
              <div className="grid grid-cols-3 gap-3">
                {['easy', 'medium', 'hard'].map((diff) => (
                  <button
                    key={diff}
                    onClick={() => setSelectedDifficulty(diff)}
                    className={`py-3 rounded-xl border-2 font-medium capitalize transition-all ${
                      selectedDifficulty === diff
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-600'
                        : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-primary-300'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
                {selectedDifficulty === 'easy' && '✨ Perfect for beginners and learning basics'}
                {selectedDifficulty === 'medium' && '🎯 Recommended based on your Level ' + studentLevel}
                {selectedDifficulty === 'hard' && '🔥 Challenge yourself with advanced questions'}
              </p>
            </div>
          </div>
        </div>

        {/* Start Quiz Button */}
        <div className="text-center">
          <button
            onClick={handleStartQuiz}
            disabled={!selectedTopic && !customTopic.trim()}
            className="px-12 py-4 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white rounded-xl font-bold text-lg shadow-2xl hover:shadow-3xl transition-all disabled:cursor-not-allowed flex items-center justify-center gap-3 mx-auto"
          >
            Start Quiz
            <ArrowRight className="h-6 w-6" />
          </button>
          
          {!selectedTopic && !customTopic.trim() && (
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-4">
              Select a topic or enter a custom one to begin
            </p>
          )}
        </div>

        {/* Quiz Features */}
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          <div className="text-center p-6 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700">
            <div className="inline-flex p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl mb-4">
              <Brain className="h-8 w-8 text-blue-600" />
            </div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              AI-Generated Questions
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Questions adapt to your skill level
            </p>
          </div>

          <div className="text-center p-6 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700">
            <div className="inline-flex p-3 bg-green-100 dark:bg-green-900/30 rounded-xl mb-4">
              <Target className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              Instant Feedback
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Learn from explanations immediately
            </p>
          </div>

          <div className="text-center p-6 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700">
            <div className="inline-flex p-3 bg-purple-100 dark:bg-purple-900/30 rounded-xl mb-4">
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              Track Progress
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Earn XP and level up your skills
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}