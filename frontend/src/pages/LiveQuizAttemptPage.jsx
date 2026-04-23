import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../services/api'
import toast from 'react-hot-toast'
import { connectLiveQuizSocket } from '../services/liveQuizSocket'
import { useAuth } from '../contexts/AuthContext'
import {
  Clock, Loader, CheckCircle, XCircle, ArrowRight,
  Award, Target, Home, Send, ShieldAlert, Trophy, Users
} from 'lucide-react'

export default function LiveQuizAttemptPage() {
  const { quizCode } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [quiz, setQuiz] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quizPhase, setQuizPhase] = useState('waiting')
  const [participantCount, setParticipantCount] = useState(0)

  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [top3, setTop3] = useState([])

  const [timeLeft, setTimeLeft] = useState(0)
  const [startCountdown, setStartCountdown] = useState(0)
  const timerRef = useRef(null)
  const startTimeRef = useRef(null)

  const getBadgeType = (row, index) => row?.badgeType || ['gold', 'silver', 'bronze'][index] || 'bronze'
  const getBadgeColor = (badgeType) => {
    if (badgeType === 'gold') return 'text-yellow-500'
    if (badgeType === 'silver') return 'text-slate-400'
    return 'text-amber-700'
  }

  useEffect(() => {
    fetchQuiz()
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizCode])

  useEffect(() => {
    if (!user?.token) return
    const socket = connectLiveQuizSocket(user.token)
    if (!socket) return

    socket.emit('join_live_quiz_room', { quizCode })

    const onStarted = (payload) => {
      if (payload?.quizCode !== quizCode) return
      toast.success('Quiz has started. You can begin now!')
      fetchQuiz()
    }

    const onEnded = (payload) => {
      if (payload?.quizCode !== quizCode) return
      setQuizPhase('ended')
      setLeaderboard(payload?.leaderboard || [])
      setTop3(payload?.top3 || [])
      setTimeLeft(0)
      if (timerRef.current) clearInterval(timerRef.current)

      const myTop3Entry = payload?.top3?.find((row) => row.studentId === user?.studentId)
      if (myTop3Entry) {
        const badgeType = myTop3Entry.badgeType || 'bronze'
        const xpBonus = myTop3Entry.xpBonus || 0
        toast.success(`You earned a ${badgeType} badge${xpBonus ? ` and +${xpBonus} XP` : ''}!`)
      } else {
        toast('Quiz has ended. Leaderboard is ready.')
      }
    }

    const onParticipants = (payload) => {
      if (payload?.quizCode !== quizCode) return
      setParticipantCount(payload?.participantCount || 0)
    }

    socket.on('live_quiz_started', onStarted)
    socket.on('live_quiz_ended', onEnded)
    socket.on('live_quiz_participants_updated', onParticipants)

    return () => {
      socket.emit('leave_live_quiz_room', { quizCode })
      socket.off('live_quiz_started', onStarted)
      socket.off('live_quiz_ended', onEnded)
      socket.off('live_quiz_participants_updated', onParticipants)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizCode, user])

  const beginActiveTimer = (secondsLeft) => {
    if (timerRef.current) clearInterval(timerRef.current)
    setTimeLeft(secondsLeft)

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const beginStartCountdown = (startTime) => {
    if (!startTime) return
    const updateCountdown = () => {
      const diff = Math.max(0, Math.floor((new Date(startTime).getTime() - Date.now()) / 1000))
      setStartCountdown(diff)
    }

    updateCountdown()
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      updateCountdown()
    }, 1000)
  }

  const fetchQuiz = async () => {
    try {
      setLoading(true)
      setError('')

      const res = await api.get(`/api/live-quizzes/${quizCode}`)
      if (res.data.ok) {
        const q = res.data.quiz
        const phase = res.data.quizPhase || 'started'

        setQuiz(q)
        setQuizPhase(phase)
        setParticipantCount(q.participantCount || 0)

        if (phase === 'waiting') {
          beginStartCountdown(q.startTime)
          return
        }

        if (phase === 'started') {
          setAnswers((prev) => (prev.length ? prev : new Array(q.questions.length).fill(-1)))
          const endTs = new Date(q.endTime).getTime()
          const left = Math.max(0, Math.floor((endTs - Date.now()) / 1000))
          startTimeRef.current = Date.now() - ((q.timeLimit * 60 - left) * 1000)
          beginActiveTimer(left)
        }
      }
    } catch (err) {
      if (err.response?.status === 410) {
        setQuizPhase('ended')
        setLeaderboard(err.response?.data?.leaderboard || [])
        setTop3(err.response?.data?.top3 || [])
        if (err.response?.data?.attemptResult) {
          setResult(err.response.data.attemptResult)
        }
        setError('')
      } else {
        setError(err.response?.data?.message || 'Failed to load quiz.')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (timeLeft === 0 && quizPhase === 'started' && quiz && !result && !submitting) {
      toast.error('Time is up! Submitting your answers...')
      handleSubmit()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft])

  const selectAnswer = (optionIndex) => {
    if (result || quizPhase !== 'started') return
    const updated = [...answers]
    updated[currentIndex] = optionIndex
    setAnswers(updated)
  }

  const handleSubmit = async () => {
    if (submitting || result || quizPhase !== 'started') return
    setSubmitting(true)
    clearInterval(timerRef.current)

    const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000)

    try {
      const res = await api.post(`/api/live-quizzes/${quizCode}/submit`, {
        answers,
        timeSpent,
      })
      if (res.data.ok) {
        setResult(res.data.result)
        toast.success('Quiz submitted successfully!')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit quiz.')
      if (err.response?.status === 400 || err.response?.status === 403) {
        setError(err.response?.data?.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (seconds) => {
    const safe = Math.max(0, seconds || 0)
    const m = Math.floor(safe / 60)
    const s = safe % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-12 w-12 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400">Loading quiz...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 max-w-md text-center border border-neutral-200 dark:border-neutral-700">
          <ShieldAlert className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-2">Cannot Access Quiz</h2>
          <p className="text-neutral-500 dark:text-neutral-400 mb-6">{error}</p>
          <button
            onClick={() => navigate('/quiz-selection')}
            className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium transition-colors"
          >
            Back to Quiz Hub
          </button>
        </div>
      </div>
    )
  }

  if (quizPhase === 'ended' && !result) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 border border-neutral-200 dark:border-neutral-700 mb-6">
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white mb-2">Quiz Ended</h1>
            <p className="text-neutral-600 dark:text-neutral-400">Final leaderboard based on score, submission speed, and accuracy.</p>
          </div>

          {top3.length > 0 && (
            <div className="grid md:grid-cols-3 gap-4 mb-6">
              {top3.map((row, idx) => (
                <div key={row.studentId} className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-5 border border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-neutral-500">#{idx + 1}</span>
                    <Award className={`h-5 w-5 ${getBadgeColor(getBadgeType(row, idx))}`} />
                  </div>
                  <p className="font-bold text-neutral-900 dark:text-white">{row.studentName}</p>
                  <p className="text-xs uppercase tracking-wide text-neutral-500 dark:text-neutral-400 mt-1">{getBadgeType(row, idx)} badge</p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">Score: {row.score}/{row.totalMarks}</p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Time: {formatTime(row.timeSpent)}</p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Accuracy: {row.accuracy}%</p>
                  {row.xpBonus > 0 && (
                    <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 mt-1">+{row.xpBonus} XP bonus</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Leaderboard
            </h2>
            <div className="space-y-3">
              {leaderboard.map((row) => (
                <div key={`${row.studentId}-${row.rank}`} className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-neutral-900 dark:text-white">#{row.rank} {row.studentName}</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">Accuracy {row.accuracy}%</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-bold text-neutral-900 dark:text-white">{row.score}/{row.totalMarks}</p>
                    <p className="text-neutral-500 dark:text-neutral-400">{formatTime(row.timeSpent)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (quizPhase === 'waiting' && quiz) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
        <div className="max-w-3xl mx-auto px-4 py-10">
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 border border-neutral-200 dark:border-neutral-700 text-center">
            <Clock className="h-12 w-12 text-blue-500 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-neutral-900 dark:text-white mb-2">{quiz.title}</h1>
            <p className="text-neutral-600 dark:text-neutral-400 mb-6">Quiz will begin shortly. Please stay on this page.</p>

            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-mono text-2xl font-bold mb-4">
              <Clock className="h-6 w-6" />
              {formatTime(startCountdown)}
            </div>

            <div className="text-sm text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-2">
              <Users className="h-4 w-4" />
              Participants joined: {participantCount}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (result) {
    const isPassed = result.percentage >= 50
    const reviewAnswers = result.answers || []
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
        <div className="max-w-3xl mx-auto px-4 py-8">
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 border border-neutral-200 dark:border-neutral-700 text-center mb-8">
            <div className={`inline-flex p-4 rounded-full mb-6 ${isPassed ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
              {isPassed ? <Award className="h-12 w-12 text-green-600" /> : <Target className="h-12 w-12 text-red-500" />}
            </div>
            <h1 className="text-3xl font-bold text-neutral-900 dark:text-white mb-2">
              {isPassed ? 'Great Job!' : 'Keep Practicing!'}
            </h1>
            <p className="text-neutral-500 dark:text-neutral-400 mb-6">{result.title}</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-neutral-50 dark:bg-neutral-700/50 rounded-xl p-4">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">Score</p>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">{result.percentage}%</p>
              </div>
              <div className="bg-neutral-50 dark:bg-neutral-700/50 rounded-xl p-4">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">Correct</p>
                <p className="text-2xl font-bold text-green-600">{result.correctCount}/{result.totalQuestions}</p>
              </div>
              <div className="bg-neutral-50 dark:bg-neutral-700/50 rounded-xl p-4">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">Marks</p>
                <p className="text-2xl font-bold text-indigo-600">{result.marksObtained}/{result.totalMarks}</p>
              </div>
              <div className="bg-neutral-50 dark:bg-neutral-700/50 rounded-xl p-4">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">Time</p>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">{formatTime(result.timeSpent)}</p>
              </div>
            </div>

            {quizPhase === 'ended' && top3.length > 0 && (
              <div className="text-left bg-neutral-50 dark:bg-neutral-700/30 rounded-xl p-4 mb-6 border border-neutral-200 dark:border-neutral-600">
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  Final Top 3
                </h2>
                <div className="space-y-2">
                  {top3.map((row, idx) => (
                    <div key={`${row.studentId}-${idx}`} className="flex items-center justify-between rounded-lg bg-white dark:bg-neutral-800 px-3 py-2 border border-neutral-200 dark:border-neutral-600">
                      <div>
                        <p className="font-semibold text-neutral-900 dark:text-white">#{idx + 1} {row.studentName}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 uppercase">{getBadgeType(row, idx)} badge</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-neutral-900 dark:text-white">{row.score}/{row.totalMarks}</p>
                        {row.xpBonus > 0 && <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">+{row.xpBonus} XP</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => navigate('/quiz-selection')}
              className="px-8 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-semibold transition-colors inline-flex items-center gap-2"
            >
              <Home className="h-5 w-5" />
              Back to Quiz Hub
            </button>
          </div>

          <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-4">Review Answers</h2>
          <div className="space-y-4">
            {reviewAnswers.map((a, i) => (
              <div key={i} className={`bg-white dark:bg-neutral-800 rounded-xl p-5 border-2 ${a.isCorrect ? 'border-green-200 dark:border-green-800' : 'border-red-200 dark:border-red-800'}`}>
                <div className="flex items-start gap-3 mb-2">
                  {a.isCorrect ? <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 shrink-0" /> : <XCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />}
                  <p className="font-medium text-neutral-900 dark:text-white text-sm">{a.question}</p>
                </div>
                {!a.isCorrect && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 ml-8">
                    Your answer: Option {a.selectedAnswer + 1} | Correct: Option {a.correctAnswer + 1}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const currentQ = quiz.questions[currentIndex]
  const answeredCount = answers.filter(a => a !== -1).length
  const isTimeLow = timeLeft <= 60

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-4 mb-6 border border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="font-bold text-neutral-900 dark:text-white text-lg">{quiz.title}</h1>
              <div className="flex items-center gap-3 text-sm text-neutral-500 dark:text-neutral-400 mt-1 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 rounded-full font-medium text-xs">{quiz.topic}</span>
                <span className="capitalize">{quiz.difficulty}</span>
                <span>{quiz.totalMarks} marks</span>
                <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />{participantCount}</span>
              </div>
            </div>
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-lg ${isTimeLow ? 'bg-red-100 dark:bg-red-900/30 text-red-600 animate-pulse' : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-900 dark:text-white'}`}>
              <Clock className="h-5 w-5" />
              {formatTime(timeLeft)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {quiz.questions.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`w-9 h-9 rounded-lg text-sm font-bold transition-all ${
                i === currentIndex
                  ? 'bg-primary-600 text-white shadow-lg scale-110'
                  : answers[i] !== -1
                    ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-300 dark:border-green-700'
                    : 'bg-white dark:bg-neutral-800 text-neutral-500 border border-neutral-300 dark:border-neutral-600'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 border border-neutral-200 dark:border-neutral-700 mb-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
              Question {currentIndex + 1} of {quiz.totalQuestions}
            </span>
            <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              {currentQ.marks} {currentQ.marks === 1 ? 'mark' : 'marks'}
            </span>
          </div>

          <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-6">
            {currentQ.question}
          </h2>

          <div className="space-y-3">
            {currentQ.options.map((option, oIndex) => (
              <button
                key={oIndex}
                onClick={() => selectAnswer(oIndex)}
                className={`w-full text-left px-5 py-4 rounded-xl border-2 transition-all ${
                  answers[currentIndex] === oIndex
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 shadow-md'
                    : 'border-neutral-200 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 hover:border-primary-300 dark:hover:border-primary-600 hover:bg-neutral-50 dark:hover:bg-neutral-700/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                    answers[currentIndex] === oIndex
                      ? 'bg-primary-500 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-500 dark:text-neutral-400'
                  }`}>
                    {String.fromCharCode(65 + oIndex)}
                  </span>
                  <span className="font-medium">{option}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
            className="px-5 py-3 bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl font-medium transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Previous
          </button>

          <span className="text-sm text-neutral-500 dark:text-neutral-400">
            {answeredCount}/{quiz.totalQuestions} answered
          </span>

          {currentIndex < quiz.questions.length - 1 ? (
            <button
              onClick={() => setCurrentIndex(currentIndex + 1)}
              className="px-5 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium transition-colors flex items-center gap-2"
            >
              Next <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? <Loader className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              Submit Quiz
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
