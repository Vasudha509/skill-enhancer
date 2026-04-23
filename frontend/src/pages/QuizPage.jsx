import toast from 'react-hot-toast'
import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import api from '../services/api'
import telemetry from '../services/telemetry'
import {
  Brain,
  Zap,
  CheckCircle,
  XCircle,
  Loader,
  Home,
  ChevronRight,
  Lightbulb,
  StopCircle,
  Trophy,
  Target,
  BarChart3,
  ArrowRight,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Award,
  Clock,
  Calendar,
  RotateCcw,
  BookOpen
} from 'lucide-react'

export default function QuizPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  
  // Get quiz parameters — if no topic provided via params or state, redirect to selection
  const topic = searchParams.get('topic') || location.state?.topic
  const difficulty = searchParams.get('difficulty') || location.state?.difficulty || 'medium'
  const templateId = searchParams.get('templateId') || location.state?.templateId

  useEffect(() => {
    if (!topic && !templateId) {
      navigate('/quiz-selection', { replace: true })
    }
  }, [topic, templateId, navigate])

  // ✅ NEW: Question pool management
  const [questionPool, setQuestionPool] = useState([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [poolLoading, setPoolLoading] = useState(true)
  const [isInitializing, setIsInitializing] = useState(false)
  const [isFetchingMore, setIsFetchingMore] = useState(false)
  const seenQuestionsRef = useRef([])
  const PRE_FETCH_THRESHOLD = 2  // Pre-fetch when 2 questions remain in pool

  // Quiz state
  const [currentQuestion, setCurrentQuestion] = useState(null)
  const [selectedAnswer, setSelectedAnswer] = useState(null)
  const [isAnswered, setIsAnswered] = useState(false)
  const [isCorrect, setIsCorrect] = useState(false)
  const [loading, setLoading] = useState(false)
  
  // Stats tracking
  const [streak, setStreak] = useState(0)
  const [maxStreak, setMaxStreak] = useState(0)
  const [totalCorrect, setTotalCorrect] = useState(0)
  const [totalAnswered, setTotalAnswered] = useState(0)
  const [questionHistory, setQuestionHistory] = useState([])
  
  // UI state
  const [showExplanation, setShowExplanation] = useState(false)
  const [showStopConfirm, setShowStopConfirm] = useState(false)
  const [showResults, setShowResults] = useState(false)
  
  // Student data
  const [studentLevel, setStudentLevel] = useState(3)
  const [levelUpdate, setLevelUpdate] = useState(null)
  const [startTime] = useState(Date.now())

  // ✅ LOCAL STORAGE KEY
  const STORAGE_KEY = `quiz_pool_${user?.studentId}_${topic}_${difficulty}`
  const BATCH_SIZE = 10

  // Initialize
  useEffect(() => {
    if (user?.studentId) {
      fetchStudentLevel()
    }
    // This effect intentionally runs on auth/user changes to bootstrap quiz state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  useEffect(() => {
    if (studentLevel && user?.studentId) {
      initializeQuiz()
    }
    // This effect intentionally runs when studentLevel/user are ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentLevel, user])

  const fetchStudentLevel = async () => {
    try {
      const response = await api.get(
        `/api/gamification/student/${user.studentId}`
      )
      if (response.data.ok && response.data.gamification) {
        setStudentLevel(response.data.gamification.currentLevel || 3)
        console.log('✅ Student level loaded:', response.data.gamification.currentLevel)
      }
    } catch (err) {
      console.error('❌ Error fetching student level:', err)
      setStudentLevel(3)
    }
  }

  // ✅ UPDATED: Initialize quiz with local storage
  const initializeQuiz = async () => {
    // ✅ PREVENT MULTIPLE CALLS
    if (isInitializing) {
      console.log('⏸️ Already initializing, skipping...');
      return;
    }

    try {
      setIsInitializing(true);  // ✅ SET FLAG
      setPoolLoading(true)

      // Check if we have questions in local storage
      const storedData = localStorage.getItem(STORAGE_KEY)
      
      if (storedData) {
        const parsedData = JSON.parse(storedData)
        const timeDiff = Date.now() - parsedData.timestamp
        const isExpired = timeDiff > 24 * 60 * 60 * 1000 // 24 hours

        // Check if pool is still valid (has questions left and not expired)
        if (!isExpired && parsedData.questions && parsedData.questions.length > parsedData.currentIndex) {
          console.log(`✅ Loaded ${parsedData.questions.length - parsedData.currentIndex} remaining questions from local storage`)
          setQuestionPool(parsedData.questions)
          setCurrentQuestionIndex(parsedData.currentIndex)
          setCurrentQuestion(parsedData.questions[parsedData.currentIndex])
          // Track all questions from storage as seen (for deduplication)
          trackSeenQuestions(parsedData.questions)
          setPoolLoading(false)
          setIsInitializing(false);  // ✅ RESET FLAG
          return
        } else {
          // Clear expired or exhausted data
          localStorage.removeItem(STORAGE_KEY)
        }
      }

      // No valid stored pool, fetch new questions
      await loadQuestionPool()

      // ─── AI Telemetry: Track quiz start ───────────────────
      telemetry.trackQuizStart(topic, difficulty)

    } catch (err) {
      console.error('❌ Error initializing quiz:', err)
      setPoolLoading(false)
    } finally {
      setIsInitializing(false);  // ✅ ALWAYS RESET FLAG
    }
  }

// Track seen questions for deduplication
  const trackSeenQuestions = (questions) => {
    const newSeen = questions.map(q => q.question)
    seenQuestionsRef.current = [...new Set([...seenQuestionsRef.current, ...newSeen])]
  }

  // Load question pool (initial load)
  const loadQuestionPool = async () => {
    try {
      setPoolLoading(true)
      console.log(`Loading ${BATCH_SIZE} questions...`)

      let response

      if (templateId) {
        // Load from template
        response = await api.get(
          `/api/quiz-templates/${templateId}/questions`
        )
        
        if (response.data.ok && response.data.questions.length > 0) {
          const questions = response.data.questions
          // If template has less than needed, repeat and shuffle
          const expandedQuestions = []
          while (expandedQuestions.length < BATCH_SIZE) {
            expandedQuestions.push(...questions)
          }
          const finalQuestions = expandedQuestions.slice(0, BATCH_SIZE)
          
          setQuestionPool(finalQuestions)
          setCurrentQuestionIndex(0)
          setCurrentQuestion(finalQuestions[0])
          trackSeenQuestions(finalQuestions)
          
          // Save to local storage
          saveToLocalStorage(finalQuestions, 0)
          
          console.log(`✅ Loaded ${finalQuestions.length} questions from template`)
        }
      } else {
        // Generate batch with AI
        response = await api.post('/api/quiz/generate-batch', {
          topic,
          difficulty,
          count: BATCH_SIZE,
          studentLevel,
          excludeQuestions: seenQuestionsRef.current
        })

        if (response.data.ok && response.data.questions.length > 0) {
          const questions = response.data.questions
          setQuestionPool(questions)
          setCurrentQuestionIndex(0)
          setCurrentQuestion(questions[0])
          trackSeenQuestions(questions)
          
          // Save to local storage
          saveToLocalStorage(questions, 0)
          
          console.log(`✅ Generated ${questions.length} questions ${response.data.usingFallback ? '(fallback)' : '(AI)'}`) 
          
          if (response.data.usingFallback) {
            console.log('ℹ️ Using pre-made questions (API limit reached)')
          }
        }
      }

    } catch (err) {
      console.error('❌ Error loading question pool:', err)
      toast.success('Failed to load questions. Please try again.')
    } finally {
      setPoolLoading(false)
    }
  }

  // ✅ PRE-FETCH: Load next batch and append to pool (called in background)
  const prefetchNextBatch = async () => {
    if (isFetchingMore || templateId) return
    
    try {
      setIsFetchingMore(true)
      console.log('🔄 Pre-fetching next batch of questions...')

      const response = await api.post('/api/quiz/generate-batch', {
        topic,
        difficulty,
        count: BATCH_SIZE,
        studentLevel,
        excludeQuestions: seenQuestionsRef.current
      })

      if (response.data.ok && response.data.questions.length > 0) {
        const newQuestions = response.data.questions
        trackSeenQuestions(newQuestions)

        setQuestionPool(prev => {
          const updatedPool = [...prev, ...newQuestions]
          // Update local storage with expanded pool
          saveToLocalStorage(updatedPool, currentQuestionIndex)
          return updatedPool
        })

        console.log(`✅ Pre-fetched ${newQuestions.length} new questions. Pool now has more questions available.`)
      }
    } catch (err) {
      console.error('⚠️ Pre-fetch failed (will retry on next question):', err)
    } finally {
      setIsFetchingMore(false)
    }
  }

  // ✅ NEW: Save to local storage
  const saveToLocalStorage = (questions, index) => {
    const data = {
      questions,
      currentIndex: index,
      timestamp: Date.now(),
      topic,
      difficulty
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }

  // ✅ UPDATED: Load next question from pool with pre-fetching
  const loadNextQuestion = async () => {
    const nextIndex = currentQuestionIndex + 1

    // Check if we need to load a new batch (pool fully exhausted)
    if (nextIndex >= questionPool.length) {
      console.log('📦 Question pool exhausted, loading new batch...')
      await loadQuestionPool()
      return
    }

    setCurrentQuestionIndex(nextIndex)
    setCurrentQuestion(questionPool[nextIndex])
    setSelectedAnswer(null)
    setIsAnswered(false)
    setShowExplanation(false)

    // Update local storage
    saveToLocalStorage(questionPool, nextIndex)

    const remainingInPool = questionPool.length - nextIndex - 1
    console.log(`✅ Question ${nextIndex + 1}/${questionPool.length} (${remainingInPool} remaining in pool)`)

    // ✅ PRE-FETCH: When only PRE_FETCH_THRESHOLD questions remain, fetch next batch in background
    if (remainingInPool <= PRE_FETCH_THRESHOLD && !isFetchingMore) {
      console.log(`📡 Only ${remainingInPool} questions left in pool, pre-fetching next batch...`)
      prefetchNextBatch()
    }
  }

  const handleAnswerSelect = async (answerIndex) => {
    if (isAnswered) return

    setSelectedAnswer(answerIndex)
    setIsAnswered(true)

    const correct = answerIndex === currentQuestion.correctAnswer
    setIsCorrect(correct)

    // Update stats
    const newTotalAnswered = totalAnswered + 1
    const newTotalCorrect = correct ? totalCorrect + 1 : totalCorrect
    const newStreak = correct ? streak + 1 : 0

    setTotalAnswered(newTotalAnswered)
    setTotalCorrect(newTotalCorrect)
    setStreak(newStreak)
    setMaxStreak(prev => Math.max(prev, newStreak))

    // Save to history
    const questionRecord = {
      question: currentQuestion.question,
      options: currentQuestion.options,
      userAnswer: answerIndex,
      correctAnswer: currentQuestion.correctAnswer,
      isCorrect: correct,
      explanation: currentQuestion.explanation,
      topic: currentQuestion.topic || topic,
      difficulty: currentQuestion.difficulty || difficulty
    }
    setQuestionHistory(prev => [...prev, questionRecord])

    console.log('📝 Answer recorded:', {
      correct,
      newAccuracy: Math.round((newTotalCorrect / newTotalAnswered) * 100),
      streak: newStreak
    })

    // ─── AI Telemetry: Track question answer ────────────────
    telemetry.trackQuestionAnswer(topic, correct, 0)

    // Show explanation
    setTimeout(() => {
      setShowExplanation(true)
    }, 500)

    // Save to backend
    try {
      await api.post('/api/quiz/submit', {
        studentId: user.studentId,
        topic,
        questions: [currentQuestion],
        answers: [answerIndex],
        difficulty
      })
      console.log('✅ Answer saved to backend')
    } catch (err) {
      console.error('⚠️ Failed to save answer:', err)
    }
  }

  const handleNextQuestion = () => {
    loadNextQuestion()
  }

  const handleStopQuiz = () => {
    if (totalAnswered === 0) {
      navigate('/quiz-selection')
      return
    }
    setShowStopConfirm(true)
  }

  const confirmStopQuiz = async () => {
    setLoading(true)

    const finalScore = totalAnswered > 0 
      ? Math.round((totalCorrect / totalAnswered) * 100) 
      : 0

    const timeSpent = Math.round((Date.now() - startTime) / 1000 / 60)

    console.log('🛑 Stopping quiz:', {
      totalAnswered,
      totalCorrect,
      finalScore,
      timeSpent: `${timeSpent}m`,
      remainingQuestions: questionPool.length - currentQuestionIndex - 1
    })

    try {
      const sessionResponse = await api.post(
        '/api/quiz/submit-session',
        {
          studentId: user.studentId,
          topic,
          totalAnswered,
          totalCorrect,
          finalScore,
          difficulty,
          timeSpent,
          maxStreak,
          questionHistory
        }
      )

      if (sessionResponse.data.levelInfo) {
        setLevelUpdate(sessionResponse.data.levelInfo)
      }

      console.log('✅ Quiz session saved')
      
      // ✅ Clear local storage after stopping
      localStorage.removeItem(STORAGE_KEY)
      console.log('🗑️ Local storage cleared')

      // ─── AI Telemetry: Track quiz completion ──────────────
      telemetry.trackQuizComplete(topic, finalScore, timeSpent)
      
    } catch (err) {
      console.error('⚠️ Failed to save session:', err)
    } finally {
      setLoading(false)
      setShowStopConfirm(false)
      setShowResults(true)
    }
  }

  const accuracy = totalAnswered > 0 
    ? Math.round((totalCorrect / totalAnswered) * 100) 
    : 0

  // ========== RESULTS SCREEN ==========
  if (showResults) {
    return <ResultsScreen 
      accuracy={accuracy}
      totalCorrect={totalCorrect}
      totalAnswered={totalAnswered}
      maxStreak={maxStreak}
      topic={topic}
      difficulty={difficulty}
      questionHistory={questionHistory}
      levelUpdate={levelUpdate}
      timeSpent={Math.round((Date.now() - startTime) / 1000 / 60)}
      remainingQuestions={questionPool.length - currentQuestionIndex - 1}
      onDashboard={() => navigate('/dashboard')}
      onNewQuiz={() => {
        // ✅ Clear ALL quiz pools
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('quiz_pool_')) {
            localStorage.removeItem(key)
          }
        })
        navigate('/quiz-selection')
      }}
    />
  }

  // ========== STOP CONFIRMATION MODAL ==========
  if (showStopConfirm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-6">
            <div className="inline-flex p-4 bg-orange-100 dark:bg-orange-900/30 rounded-full mb-4">
              <StopCircle className="h-12 w-12 text-orange-600" />
            </div>
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              End Quiz Session?
            </h2>
            <p className="text-neutral-600 dark:text-neutral-400">
              Your progress will be saved and you'll see your results
            </p>
          </div>

          <div className="bg-neutral-50 dark:bg-neutral-900/50 rounded-xl p-4 mb-6 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-neutral-600 dark:text-neutral-400">Questions Answered</span>
              <span className="font-bold text-neutral-900 dark:text-neutral-50">{totalAnswered}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-neutral-600 dark:text-neutral-400">Correct Answers</span>
              <span className="font-bold text-green-600">{totalCorrect}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-neutral-600 dark:text-neutral-400">Current Accuracy</span>
              <span className="font-bold text-primary-600">{accuracy}%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-neutral-600 dark:text-neutral-400">Questions Remaining in Pool</span>
              <span className="font-bold text-blue-600">{questionPool.length - currentQuestionIndex - 1}</span>
            </div>
            {maxStreak > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-neutral-600 dark:text-neutral-400">Best Streak</span>
                <span className="font-bold text-orange-600 flex items-center gap-1">
                  🔥 {maxStreak}
                </span>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setShowStopConfirm(false)}
              disabled={loading}
              className="flex-1 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-50 py-3 rounded-xl font-bold hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-all disabled:opacity-50"
            >
              Continue Quiz
            </button>
            <button
              onClick={confirmStopQuiz}
              disabled={loading}
              className="flex-1 bg-red-600 text-white py-3 rounded-xl font-bold hover:bg-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'View Results'
              )}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ========== LOADING SCREEN ==========
  if (poolLoading || (loading && !currentQuestion)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-12 w-12 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-lg text-neutral-600 dark:text-neutral-400">
            {poolLoading ? 'Preparing your quiz...' : 'Loading your quiz...'}
          </p>
          <p className="text-sm text-neutral-500 dark:text-neutral-500 mt-2">
            This will take just a moment
          </p>
        </div>
      </div>
    )
  }

  // ========== MAIN QUIZ SCREEN ==========
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800">
      {/* Sticky Header with Stats */}
      <div className="bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between flex-wrap gap-4">
            {/* Topic Info */}
            <div className="flex items-center gap-3">
              <Brain className="h-6 w-6 text-primary-600" />
              <div>
                <h1 className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
                  {topic}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className="px-2 py-0.5 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-full text-xs font-medium">
                    {difficulty}
                  </span>
                  <span className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-full text-xs font-medium">
                    Level {studentLevel}
                  </span>
                  <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full text-xs font-medium">
                    {currentQuestionIndex + 1}/{questionPool.length} in pool
                  </span>
                </div>
              </div>
            </div>

            {/* Live Stats */}
            <div className="flex items-center gap-6">
              {/* Accuracy */}
              <div className="text-center">
                <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">
                  {accuracy}%
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  Accuracy
                </div>
              </div>

              {/* Correct Count */}
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {totalCorrect}/{totalAnswered}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  Correct
                </div>
              </div>

              {/* Current Streak */}
              {streak > 0 && (
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600 flex items-center gap-1">
                    🔥 {streak}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    Streak
                  </div>
                </div>
              )}

              {/* Stop Button */}
              <button
                onClick={handleStopQuiz}
                className="px-4 py-2 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/30 transition-all flex items-center gap-2 font-medium"
              >
                <StopCircle className="h-4 w-4" />
                Stop Quiz
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Question Area */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {currentQuestion ? (
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 border border-neutral-200 dark:border-neutral-700">
            {/* Question Header */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                <span className="px-3 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-full text-sm font-medium">
                  Question #{totalAnswered + 1}
                </span>
                <div className="flex items-center gap-2">
                  {currentQuestion.topic && (
                    <span className="px-3 py-1 bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 rounded-full text-sm">
                      {currentQuestion.topic}
                    </span>
                  )}
                  <span className="px-3 py-1 bg-blue-100 dark:bg-blue-700/30 text-blue-600 dark:text-blue-400 rounded-full text-sm font-medium">
                    {questionPool.length - currentQuestionIndex - 1} left in pool
                  </span>
                </div>
              </div>
              
              <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 leading-relaxed">
                {currentQuestion.question}
              </h2>
            </div>

            {/* Answer Options */}
            <div className="space-y-3 mb-6">
              {currentQuestion.options.map((option, index) => {
                const isSelected = selectedAnswer === index
                const isCorrectAnswer = index === currentQuestion.correctAnswer
                const showCorrect = isAnswered && isCorrectAnswer
                const showWrong = isAnswered && isSelected && !isCorrectAnswer

                return (
                  <button
                    key={index}
                    onClick={() => handleAnswerSelect(index)}
                    disabled={isAnswered}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      showCorrect
                        ? 'border-green-500 bg-green-50 dark:bg-green-900/20 shadow-lg'
                        : showWrong
                        ? 'border-red-500 bg-red-50 dark:bg-red-900/20 shadow-lg'
                        : isSelected
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600 hover:shadow-md'
                    } ${isAnswered ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`flex-shrink-0 ${
                        showCorrect
                          ? 'text-green-600'
                          : showWrong
                          ? 'text-red-600'
                          : isSelected
                          ? 'text-primary-600'
                          : 'text-neutral-400'
                      }`}>
                        {showCorrect ? (
                          <CheckCircle className="h-6 w-6" />
                        ) : showWrong ? (
                          <XCircle className="h-6 w-6" />
                        ) : (
                          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                            isSelected
                              ? 'border-primary-500 bg-primary-500'
                              : 'border-neutral-300 dark:border-neutral-600'
                          }`}>
                            {isSelected && (
                              <div className="w-3 h-3 bg-white rounded-full" />
                            )}
                          </div>
                        )}
                      </div>

                      <span className={`flex-1 font-medium ${
                        showCorrect
                          ? 'text-green-900 dark:text-green-100'
                          : showWrong
                          ? 'text-red-900 dark:text-red-100'
                          : 'text-neutral-900 dark:text-neutral-50'
                      }`}>
                        {option}
                      </span>

                      {showCorrect && (
                        <span className="px-3 py-1 bg-green-600 text-white rounded-full text-xs font-bold">
                          ✓ CORRECT
                        </span>
                      )}
                      {showWrong && (
                        <span className="px-3 py-1 bg-red-600 text-white rounded-full text-xs font-bold">
                          ✗ INCORRECT
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Explanation Panel */}
            {showExplanation && currentQuestion.explanation && (
              <div className={`p-4 rounded-xl mb-6 border-2 ${
                isCorrect
                  ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                  : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
              }`}>
                <div className="flex items-start gap-3">
                  <Lightbulb className={`h-5 w-5 flex-shrink-0 mt-0.5 ${
                    isCorrect ? 'text-green-600' : 'text-red-600'
                  }`} />
                  <div className="flex-1">
                    <h4 className={`font-bold mb-2 ${
                      isCorrect
                        ? 'text-green-900 dark:text-green-100'
                        : 'text-red-900 dark:text-red-100'
                    }`}>
                      {isCorrect ? '✨ Excellent! You got it right!' : '📚 Let\'s learn from this:'}
                    </h4>
                    <p className={`text-sm leading-relaxed ${
                      isCorrect
                        ? 'text-green-800 dark:text-green-200'
                        : 'text-red-800 dark:text-red-200'
                    }`}>
                      {currentQuestion.explanation}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Action Button */}
            <div>
              {isAnswered ? (
                <button
                  onClick={handleNextQuestion}
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-primary-600 to-accent-600 text-white py-4 rounded-xl font-bold hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader className="h-5 w-5 animate-spin" />
                      Loading Next Question...
                    </>
                  ) : (
                    <>
                      Next Question
                      <ChevronRight className="h-5 w-5" />
                    </>
                  )}
                </button>
              ) : (
                <div className="w-full bg-neutral-100 dark:bg-neutral-700 text-neutral-400 dark:text-neutral-500 py-4 rounded-xl font-bold text-center flex items-center justify-center gap-2">
                  <AlertCircle className="h-5 w-5" />
                  Select an answer to continue
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-12 bg-white dark:bg-neutral-800 rounded-2xl shadow-xl">
            <AlertCircle className="h-16 w-16 text-neutral-400 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              No Question Available
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400 mb-6">
              Unable to load questions
            </p>
            <button
              onClick={loadQuestionPool}
              className="px-6 py-3 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-700 inline-flex items-center gap-2"
            >
              <RotateCcw className="h-5 w-5" />
              Load Questions
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ========== RESULTS SCREEN COMPONENT (Keep existing, no changes) ==========
function ResultsScreen({ 
  accuracy, 
  totalCorrect, 
  totalAnswered, 
  maxStreak, 
  topic, 
  difficulty,
  questionHistory,
  levelUpdate,
  timeSpent,
  remainingQuestions,
  onDashboard,
  onNewQuiz
}) {
  const navigate = useNavigate()
  const [showDetails, setShowDetails] = useState(false)

  const performanceLevel = accuracy >= 90 ? 'outstanding' :
                          accuracy >= 80 ? 'excellent' :
                          accuracy >= 70 ? 'good' :
                          accuracy >= 60 ? 'fair' : 'needs-improvement'

  const performanceConfig = {
    'outstanding': { emoji: '🌟', text: 'Outstanding Performance!', color: 'purple', gradient: 'from-purple-500 to-pink-500' },
    'excellent': { emoji: '🎉', text: 'Excellent Work!', color: 'green', gradient: 'from-green-500 to-emerald-500' },
    'good': { emoji: '👍', text: 'Good Job!', color: 'blue', gradient: 'from-blue-500 to-cyan-500' },
    'fair': { emoji: '📚', text: 'Keep Practicing!', color: 'yellow', gradient: 'from-yellow-500 to-orange-500' },
    'needs-improvement': { emoji: '💪', text: 'Room for Improvement', color: 'orange', gradient: 'from-orange-500 to-red-500' }
  }

  const config = performanceConfig[performanceLevel]

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className={`inline-flex p-6 bg-gradient-to-br ${config.gradient} rounded-full mb-6 shadow-2xl animate-bounce`}>
            <Trophy className="h-16 w-16 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-3">
            Quiz Complete! {config.emoji}
          </h1>
          <p className="text-xl text-neutral-600 dark:text-neutral-400">
            {config.text}
          </p>
          <p className="text-neutral-500 dark:text-neutral-500 mt-2">
            {topic} • {difficulty} difficulty
          </p>
        </div>

        {/* Main Stats Grid */}
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20 rounded-2xl p-6 text-center border-2 border-primary-200 dark:border-primary-800 shadow-lg">
            <div className="text-5xl font-bold text-primary-600 mb-2">
              {accuracy}%
            </div>
            <div className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
              Overall Accuracy
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 rounded-2xl p-6 text-center border-2 border-green-200 dark:border-green-800 shadow-lg">
            <div className="text-5xl font-bold text-green-600 mb-2">
              {totalCorrect}
            </div>
            <div className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
              Correct Answers
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/20 dark:to-orange-800/20 rounded-2xl p-6 text-center border-2 border-orange-200 dark:border-orange-800 shadow-lg">
            <div className="text-5xl font-bold text-orange-600 mb-2 flex items-center justify-center gap-2">
              🔥 {maxStreak}
            </div>
            <div className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
              Best Streak
            </div>
          </div>
        </div>

        {/* Performance Summary Card */}
        <div className={`bg-gradient-to-r ${config.gradient} text-white rounded-2xl p-6 mb-6 shadow-2xl`}>
          <div className="text-center">
            <div className="text-2xl font-bold mb-2">{config.text}</div>
            <div className="text-lg opacity-90">
              You answered {totalCorrect} out of {totalAnswered} questions correctly
            </div>
            {remainingQuestions > 0 && (
              <div className="text-sm opacity-80 mt-2">
                ({remainingQuestions} questions remaining in the pool when you stopped)
              </div>
            )}
          </div>
        </div>

        {/* Detailed Stats */}
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 mb-6 border border-neutral-200 dark:border-neutral-700">
          <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary-600" />
            Session Statistics
          </h3>
          
          <div className="grid md:grid-cols-2 gap-4">
            <StatItem 
              icon={Target} 
              label="Questions Answered" 
              value={totalAnswered}
              color="neutral"
            />
            <StatItem 
              icon={CheckCircle} 
              label="Correct Answers" 
              value={totalCorrect}
              color="green"
            />
            <StatItem 
              icon={XCircle} 
              label="Incorrect Answers" 
              value={totalAnswered - totalCorrect}
              color="red"
            />
            <StatItem 
              icon={Clock} 
              label="Time Spent" 
              value={`${timeSpent} min`}
              color="blue"
            />
          </div>
        </div>

        {/* Level Update */}
        {levelUpdate && (
          <div className={`p-5 rounded-2xl mb-6 border-2 shadow-lg ${
            levelUpdate.levelChange > 0
              ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
              : levelUpdate.levelChange < 0
              ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
              : levelUpdate.xpChange < 0
              ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800'
              : 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
          }`}>
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-full ${
                levelUpdate.levelChange > 0 ? 'bg-green-500' :
                levelUpdate.levelChange < 0 ? 'bg-red-500' : 'bg-blue-500'
              }`}>
                {levelUpdate.levelChange > 0 ? (
                  <TrendingUp className="h-6 w-6 text-white" />
                ) : levelUpdate.levelChange < 0 ? (
                  <TrendingDown className="h-6 w-6 text-white" />
                ) : (
                  <Award className="h-6 w-6 text-white" />
                )}
              </div>
              <div className="flex-1">
                {levelUpdate.levelChange > 0 && (
                  <div>
                    <div className="font-bold text-lg text-green-900 dark:text-green-100">
                      🎉 Level Up! Level {levelUpdate.previousLevel} → {levelUpdate.currentLevel}
                    </div>
                    <div className="text-green-800 dark:text-green-200">
                      Earned {levelUpdate.xpChange} XP
                    </div>
                  </div>
                )}
                {levelUpdate.levelChange < 0 && (
                  <div>
                    <div className="font-bold text-lg text-red-900 dark:text-red-100">
                      📉 Level Adjusted: Level {levelUpdate.previousLevel} → {levelUpdate.currentLevel}
                    </div>
                    <div className="text-red-800 dark:text-red-200">
                      {levelUpdate.reason || 'Keep practicing to level up!'}
                    </div>
                  </div>
                )}
                {levelUpdate.levelChange === 0 && (
                  <div>
                    <div className="font-bold text-lg text-neutral-900 dark:text-neutral-50">
                      Level {levelUpdate.currentLevel} • {levelUpdate.xpChange >= 0 ? '+' : ''}{levelUpdate.xpChange} XP
                    </div>
                    <div className="text-neutral-600 dark:text-neutral-400">
                      Total XP: {levelUpdate.currentXP}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Question Review */}
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-6 mb-6 border border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 flex items-center gap-2">
              <Lightbulb className="h-6 w-6 text-yellow-500" />
              Question Review
            </h3>
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="px-4 py-2 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-900/50 transition-all font-medium"
            >
              {showDetails ? 'Hide Details' : 'Show Details'}
            </button>
          </div>

          {showDetails && (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {questionHistory.map((item, index) => (
                <div 
                  key={index} 
                  className={`p-4 rounded-xl border-2 ${
                    item.isCorrect 
                      ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' 
                      : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                  }`}
                >
                  <div className="flex items-start gap-3 mb-2">
                    {item.isCorrect ? (
                      <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <div className="font-medium text-neutral-900 dark:text-neutral-50 mb-2">
                        Q{index + 1}: {item.question}
                      </div>
                      <div className="text-sm space-y-1">
                        <div className={`font-medium ${
                          item.isCorrect 
                            ? 'text-green-800 dark:text-green-200' 
                            : 'text-red-800 dark:text-red-200'
                        }`}>
                          Your answer: {item.options[item.userAnswer]}
                        </div>
                        {!item.isCorrect && (
                          <div className="text-green-800 dark:text-green-200 font-medium">
                            Correct answer: {item.options[item.correctAnswer]}
                          </div>
                        )}
                        {item.explanation && (
                          <div className="text-neutral-600 dark:text-neutral-400 mt-2 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                            💡 {item.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid md:grid-cols-3 gap-4">
          <button
            onClick={() => navigate('/learning', { 
              state: { 
                topic, 
                difficulty,
                fromQuiz: true,
                quizScore: accuracy
              } 
            })}
            className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-4 rounded-xl font-bold hover:shadow-2xl transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            <BookOpen className="h-5 w-5" />
            Learn {topic}
          </button>

          <button
            onClick={onDashboard}
            className="bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-50 py-4 rounded-xl font-bold hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            <Home className="h-5 w-5" />
            Dashboard
          </button>

          <button
            onClick={onNewQuiz}
            className="bg-gradient-to-r from-primary-600 to-accent-600 text-white py-4 rounded-xl font-bold hover:shadow-2xl transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            Start New Quiz
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>

        {accuracy < 70 && (
          <div className="mt-6 p-4 bg-orange-50 dark:bg-orange-900/20 border-2 border-orange-200 dark:border-orange-800 rounded-xl">
            <div className="flex items-start gap-3">
              <Lightbulb className="h-6 w-6 text-orange-600 flex-shrink-0" />
              <div>
                <h4 className="font-bold text-orange-900 dark:text-orange-100 mb-1">
                  💡 Suggestion
                </h4>
                <p className="text-sm text-orange-800 dark:text-orange-200 mb-3">
                  You scored {accuracy}% on this quiz. Consider learning more about {topic} to improve your understanding!
                </p>
                <button
                  onClick={() => navigate('/learning', { 
                    state: { topic, difficulty: 'beginner' } 
                  })}
                  className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-all text-sm font-medium flex items-center gap-2"
                >
                  <BookOpen className="h-4 w-4" />
                  Learn {topic} Now
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function StatItem({ icon, label, value, color }) {
  const colorClasses = {
    neutral: 'text-neutral-600 dark:text-neutral-400',
    green: 'text-green-600',
    red: 'text-red-600',
    blue: 'text-blue-600'
  }

  return (
    <div className="flex items-center gap-3 p-3 bg-neutral-50 dark:bg-neutral-900/50 rounded-xl">
      {React.createElement(icon, { className: `h-5 w-5 ${colorClasses[color]}` })}
      <div className="flex-1">
        <div className="text-sm text-neutral-600 dark:text-neutral-400">{label}</div>
        <div className="text-xl font-bold text-neutral-900 dark:text-neutral-50">{value}</div>
      </div>
    </div>
  )
}