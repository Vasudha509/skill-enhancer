import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import { connectLiveQuizSocket } from '../services/liveQuizSocket'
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
  Sparkles,
  Radio,
  Clock,
  Award,
  CheckCircle,
  Users,
  AlertCircle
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
  const [liveQuizzes, setLiveQuizzes] = useState([])
  const [liveLoading, setLiveLoading] = useState(true)
  const [nowTs, setNowTs] = useState(Date.now())

  useEffect(() => {
    if (user?.studentId) {
      fetchStudentData()
      fetchLiveQuizzes()
    }
  }, [user])

  useEffect(() => {
    const timer = setInterval(() => setNowTs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!user?.token) return
    const socket = connectLiveQuizSocket(user.token)
    if (!socket) return

    const refresh = () => fetchLiveQuizzes()
    const onParticipants = (payload) => {
      if (!payload?.quizCode) return
      setLiveQuizzes((prev) => prev.map((q) => (
        q.quizCode === payload.quizCode
          ? { ...q, participantCount: payload.participantCount ?? q.participantCount }
          : q
      )))
    }

    socket.on('live_quiz_started', refresh)
    socket.on('live_quiz_ended', refresh)
    socket.on('live_quiz_participants_updated', onParticipants)

    return () => {
      socket.off('live_quiz_started', refresh)
      socket.off('live_quiz_ended', refresh)
      socket.off('live_quiz_participants_updated', onParticipants)
    }
  }, [user])

  const fetchStudentData = async () => {
    try {
      setLoading(true)

      const levelResponse = await api.get(
        `/api/gamification/student/${user.studentId}`
      )
      if (levelResponse.data.ok) {
        setStudentLevel(levelResponse.data.gamification.currentLevel || 3)
        if (levelResponse.data.gamification.currentLevel >= 7) {
          setSelectedDifficulty('hard')
        } else if (levelResponse.data.gamification.currentLevel >= 4) {
          setSelectedDifficulty('medium')
        } else {
          setSelectedDifficulty('easy')
        }
      }

      const historyResponse = await api.get(
        `/api/quiz/history/${user.studentId}`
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

  const fetchLiveQuizzes = async () => {
    try {
      setLiveLoading(true)
      const res = await api.get('/api/live-quizzes')
      if (res.data.ok) setLiveQuizzes(res.data.quizzes)
    } catch (err) {
      console.error('Error fetching live quizzes:', err)
    } finally {
      setLiveLoading(false)
    }
  }

  const handleStartQuiz = () => {
    const topic = customTopic.trim() || selectedTopic

    if (!topic) {
      toast.error('Please select or enter a topic')
      return
    }

    navigate('/quiz', {
      state: { topic, difficulty: selectedDifficulty, studentLevel }
    })
  }

  const handleJoinLiveQuiz = async (quizCode) => {
    try {
      const res = await api.post(`/api/live-quizzes/${quizCode}/join`)
      if (res.data.ok) {
        toast.success('Joined! Quiz will begin shortly.')
        navigate(`/live-quiz/${quizCode}`)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to join this live quiz.')
      fetchLiveQuizzes()
    }
  }

  const formatCountdown = (startTime) => {
    if (!startTime) return 'Starts soon'
    const diff = Math.max(0, Math.floor((new Date(startTime).getTime() - nowTs) / 1000))
    const mins = Math.floor(diff / 60)
    const secs = diff % 60
    return diff > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : 'Starting...'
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
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex p-4 bg-gradient-to-br from-primary-500 to-accent-500 rounded-full mb-6">
            <Brain className="h-12 w-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-3">
            Quiz Hub
          </h1>
          <p className="text-xl text-neutral-600 dark:text-neutral-400 mb-2">
            Practice on your own or participate in live quizzes
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-full text-sm font-medium">
            <Target className="h-4 w-4" />
            Your Level: {studentLevel}
          </div>
        </div>

        {/* Two-column layout: Start New Quiz (left) | Live Quizzes (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* LEFT: Start New Quiz — 3 cols */}
          <div className="lg:col-span-3 space-y-8">
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden">
              <div className="bg-gradient-to-r from-primary-600 to-accent-600 px-6 py-4">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Brain className="h-6 w-6" />
                  Start New Quiz
                </h2>
                <p className="text-primary-100 text-sm mt-1">Choose a topic and difficulty to generate AI-powered questions</p>
              </div>

              <div className="p-6 space-y-6">
                {/* Popular Topics */}
                <div>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary-600" />
                    Popular Topics
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {popularTopics.map((topic) => (
                      <button
                        key={topic.name}
                        onClick={() => { setSelectedTopic(topic.name); setCustomTopic('') }}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${
                          selectedTopic === topic.name
                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 shadow-lg scale-[1.02]'
                            : 'border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600 hover:shadow-md'
                        }`}
                      >
                        <div className={`inline-flex p-2 bg-gradient-to-br ${topic.color} rounded-lg mb-2`}>
                          <topic.icon className="h-5 w-5 text-white" />
                        </div>
                        <div className="font-bold text-neutral-900 dark:text-neutral-50 text-sm">{topic.name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Topics */}
                {recentTopics.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-2 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-primary-600" />
                      Recent Topics
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {recentTopics.map((topic, i) => (
                        <button
                          key={i}
                          onClick={() => { setSelectedTopic(topic); setCustomTopic('') }}
                          className={`px-4 py-2 rounded-lg border transition-all text-sm font-medium ${
                            selectedTopic === topic
                              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-600'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-primary-300'
                          }`}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Custom Topic */}
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Or enter a custom topic</label>
                  <input
                    type="text"
                    value={customTopic}
                    onChange={(e) => { setCustomTopic(e.target.value); if (e.target.value.trim()) setSelectedTopic('') }}
                    placeholder="e.g., Machine Learning, TypeScript..."
                    className="w-full px-4 py-3 bg-neutral-50 dark:bg-neutral-900 border-2 border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:border-primary-500 dark:text-white"
                  />
                </div>

                {/* Difficulty */}
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Difficulty Level</label>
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
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    {selectedDifficulty === 'easy' && '✨ Perfect for beginners'}
                    {selectedDifficulty === 'medium' && '🎯 Recommended for Level ' + studentLevel}
                    {selectedDifficulty === 'hard' && '🔥 Advanced challenge'}
                  </p>
                </div>

                {/* Start Button */}
                <button
                  onClick={handleStartQuiz}
                  disabled={!selectedTopic && !customTopic.trim()}
                  className="w-full py-4 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white rounded-xl font-bold text-lg shadow-xl hover:shadow-2xl transition-all disabled:cursor-not-allowed flex items-center justify-center gap-3"
                >
                  Start Quiz
                  <ArrowRight className="h-6 w-6" />
                </button>
                {!selectedTopic && !customTopic.trim() && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 text-center">Select a topic to begin</p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Live Quizzes — 2 cols */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden sticky top-4">
              <div className="bg-gradient-to-r from-red-500 to-orange-500 px-6 py-4">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Radio className="h-6 w-6 animate-pulse" />
                  Live Quizzes
                </h2>
                <p className="text-red-100 text-sm mt-1">Admin-activated quizzes available now</p>
              </div>

              <div className="p-4 max-h-[70vh] overflow-y-auto">
                {liveLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader className="h-6 w-6 text-red-500 animate-spin" />
                  </div>
                ) : liveQuizzes.length === 0 ? (
                  <div className="text-center py-12 px-4">
                    <Radio className="h-10 w-10 text-neutral-300 dark:text-neutral-600 mx-auto mb-3" />
                    <p className="text-neutral-500 dark:text-neutral-400 font-medium">No live quizzes right now</p>
                    <p className="text-neutral-400 dark:text-neutral-500 text-sm mt-1">Check back later or start a practice quiz!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {liveQuizzes.map((quiz) => (
                      <div
                        key={quiz.quizCode}
                        className="bg-neutral-50 dark:bg-neutral-700/50 rounded-xl p-4 border border-neutral-200 dark:border-neutral-600 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-bold text-neutral-900 dark:text-white text-sm leading-tight">{quiz.title}</h3>
                          {quiz.hasAttempted && (
                            <span className="shrink-0 ml-2 inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-semibold">
                              <CheckCircle className="h-3 w-3" />
                              Done
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 rounded-full font-medium">{quiz.topic}</span>
                          <span className="capitalize inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 dark:bg-neutral-600 text-neutral-600 dark:text-neutral-300 rounded-full">{quiz.difficulty}</span>
                          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{quiz.timeLimit} min</span>
                          <span className="inline-flex items-center gap-1"><Award className="h-3 w-3" />{quiz.totalMarks} marks</span>
                          <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{quiz.participantCount || 0}</span>
                        </div>

                        {quiz.quizPhase === 'waiting' && (
                          <div className="mb-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 px-3 py-2 text-xs text-blue-700 dark:text-blue-300 font-medium flex items-center justify-between">
                            <span>Starts in {formatCountdown(quiz.startTime)}</span>
                            {quiz.joined && <span className="text-blue-600 dark:text-blue-300">Joined</span>}
                          </div>
                        )}

                        {quiz.quizPhase === 'started' && !quiz.joined && !quiz.hasAttempted && (
                          <div className="mb-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 font-medium flex items-center gap-2">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Quiz already started. Join is disabled.
                          </div>
                        )}

                        {quiz.hasAttempted ? (
                          <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-2 text-xs text-green-700 dark:text-green-400">
                            Score: <strong>{quiz.attemptResult?.marksObtained}/{quiz.attemptResult?.totalMarks}</strong> ({quiz.attemptResult?.percentage}%)
                          </div>
                        ) : quiz.joined ? (
                          <button
                            onClick={() => navigate(`/live-quiz/${quiz.quizCode}`)}
                            className="w-full py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold text-sm transition-colors"
                          >
                            Open Waiting Room
                          </button>
                        ) : (
                          <button
                            onClick={() => handleJoinLiveQuiz(quiz.quizCode)}
                            disabled={!quiz.canJoin}
                            className="w-full py-2 bg-red-500 hover:bg-red-600 disabled:bg-neutral-400 disabled:cursor-not-allowed text-white rounded-lg font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                          >
                            <Radio className="h-4 w-4" />
                            {quiz.canJoin ? 'Join Live Quiz' : 'Join Closed'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Features row */}
        <div className="mt-10 grid md:grid-cols-3 gap-6">
          <div className="text-center p-6 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700">
            <div className="inline-flex p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl mb-4">
              <Brain className="h-8 w-8 text-blue-600" />
            </div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">AI-Generated Questions</h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">Questions adapt to your skill level</p>
          </div>
          <div className="text-center p-6 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700">
            <div className="inline-flex p-3 bg-green-100 dark:bg-green-900/30 rounded-xl mb-4">
              <Target className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">Instant Feedback</h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">Learn from explanations immediately</p>
          </div>
          <div className="text-center p-6 bg-white dark:bg-neutral-800 rounded-2xl shadow-lg border border-neutral-200 dark:border-neutral-700">
            <div className="inline-flex p-3 bg-purple-100 dark:bg-purple-900/30 rounded-xl mb-4">
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">Track Progress</h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">Earn XP and level up your skills</p>
          </div>
        </div>
      </div>
    </div>
  )
}