import { useState, useEffect } from 'react'
import { X, Clock, CheckCircle, XCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'

export default function TimedQuiz({ template, timeLimit, onClose, onComplete }) {
  const { user } = useAuth()
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState({})
  const [timeRemaining, setTimeRemaining] = useState(timeLimit * 60) // Convert minutes to seconds
  const [quizStartTime] = useState(Date.now())
  const [showResults, setShowResults] = useState(false)
  const [results, setResults] = useState(null)

  const questions = template.questions || []

  // Timer
  useEffect(() => {
    if (showResults) return

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          handleSubmit()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [showResults])

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleAnswerSelect = (questionIndex, answerIndex) => {
    setSelectedAnswers({
      ...selectedAnswers,
      [questionIndex]: answerIndex
    })
  }

  const handleSubmit = async () => {
    const timeSpent = Math.floor((Date.now() - quizStartTime) / 1000)
    let correctCount = 0

    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswer) {
        correctCount++
      }
    })

    const percentageScore = Math.round((correctCount / questions.length) * 100)
    
    // Calculate speed bonus (faster completion = more bonus)
    const timeLimitSeconds = timeLimit * 60
    const speedBonus = Math.max(0, Math.floor(((timeLimitSeconds - timeSpent) / timeLimitSeconds) * 20))

    const finalResults = {
      score: correctCount,
      total: questions.length,
      percentage: percentageScore,
      timeSpent,
      speedBonus,
      answers: selectedAnswers
    }

    setResults(finalResults)
    setShowResults(true)

    // Save to history
    try {
      await axios.post('http://localhost:3001/api/quiz/submit', {
        studentId: user.studentId,
        topic: template.topic,
        score: correctCount,
        difficulty: template.difficulty,
        questions: questions
      })

      // Award XP
      const xpAmount = correctCount * 10 + speedBonus
      await axios.post('http://localhost:3001/api/gamification/award-xp', {
        studentId: user.studentId,
        xpAmount,
        reason: `Completed timed quiz: ${template.templateName}`,
        category: 'quiz'
      })
    } catch (err) {
      console.error('Error saving quiz results:', err)
    }
  }

  if (showResults && results) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Quiz Results
            </h2>
            <button
              onClick={() => {
                onComplete(results)
                onClose()
              }}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Results Summary */}
          <div className="p-6">
            <div className="bg-gradient-to-r from-primary-500 to-purple-600 rounded-lg p-6 text-white mb-6">
              <div className="text-center">
                <div className="text-6xl font-bold mb-2">{results.percentage}%</div>
                <div className="text-xl mb-4">
                  {results.score} / {results.total} Correct
                </div>
                <div className="flex justify-center gap-8 text-sm">
                  <div>
                    <div className="opacity-90">Time Spent</div>
                    <div className="font-bold">{formatTime(results.timeSpent)}</div>
                  </div>
                  <div>
                    <div className="opacity-90">Speed Bonus</div>
                    <div className="font-bold">+{results.speedBonus} XP</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Question Review */}
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
              Review Answers
            </h3>

            <div className="space-y-4">
              {questions.map((q, idx) => {
                const userAnswer = results.answers[idx]
                const isCorrect = userAnswer === q.correctAnswer

                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-lg border-2 ${
                      isCorrect
                        ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                        : 'border-red-500 bg-red-50 dark:bg-red-900/20'
                    }`}
                  >
                    <div className="flex items-start gap-3 mb-3">
                      {isCorrect ? (
                        <CheckCircle className="h-6 w-6 text-green-500 flex-shrink-0" />
                      ) : (
                        <XCircle className="h-6 w-6 text-red-500 flex-shrink-0" />
                      )}
                      <div className="flex-1">
                        <div className="font-semibold text-gray-900 dark:text-white mb-2">
                          {idx + 1}. {q.question}
                        </div>
                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => (
                            <div
                              key={optIdx}
                              className={`p-2 rounded ${
                                optIdx === q.correctAnswer
                                  ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 font-medium'
                                  : optIdx === userAnswer && !isCorrect
                                  ? 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300'
                                  : 'text-gray-700 dark:text-gray-300'
                              }`}
                            >
                              {opt}
                              {optIdx === q.correctAnswer && ' ✓'}
                              {optIdx === userAnswer && !isCorrect && ' ✗'}
                            </div>
                          ))}
                        </div>
                        {q.explanation && (
                          <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded text-sm text-blue-900 dark:text-blue-300">
                            <strong>Explanation:</strong> {q.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => {
                  onComplete(results)
                  onClose()
                }}
                className="bg-primary-600 text-white px-6 py-2 rounded-md hover:bg-primary-700 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-4xl w-full">
        {/* Header with Timer */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {template.templateName}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Question {currentQuestion + 1} of {questions.length}
            </p>
          </div>
          <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
            timeRemaining < 60 ? 'bg-red-100 text-red-700' : 'bg-primary-100 text-primary-700'
          }`}>
            <Clock className="h-5 w-5" />
            <span className="text-xl font-bold">{formatTime(timeRemaining)}</span>
          </div>
        </div>

        {/* Question */}
        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              {questions[currentQuestion]?.question}
            </h3>
            <div className="space-y-3">
              {questions[currentQuestion]?.options.map((option, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAnswerSelect(currentQuestion, idx)}
                  className={`w-full text-left p-4 rounded-lg border-2 transition-colors ${
                    selectedAnswers[currentQuestion] === idx
                      ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:border-primary-400'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      selectedAnswers[currentQuestion] === idx
                        ? 'border-primary-600 bg-primary-600'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}>
                      {selectedAnswers[currentQuestion] === idx && (
                        <div className="w-3 h-3 bg-white rounded-full" />
                      )}
                    </div>
                    <span className="text-gray-900 dark:text-white">{option}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Progress Dots */}
          <div className="flex justify-center gap-2 mb-6">
            {questions.map((_, idx) => (
              <div
                key={idx}
                className={`w-3 h-3 rounded-full ${
                  selectedAnswers[idx] !== undefined
                    ? 'bg-primary-600'
                    : idx === currentQuestion
                    ? 'bg-primary-300'
                    : 'bg-gray-300 dark:bg-gray-600'
                }`}
              />
            ))}
          </div>

          {/* Navigation */}
          <div className="flex justify-between">
            <button
              onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
              disabled={currentQuestion === 0}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-5 w-5" />
              Previous
            </button>

            {currentQuestion === questions.length - 1 ? (
              <button
                onClick={handleSubmit}
                className="bg-primary-600 text-white px-6 py-2 rounded-md hover:bg-primary-700 font-medium"
              >
                Submit Quiz
              </button>
            ) : (
              <button
                onClick={() => setCurrentQuestion(Math.min(questions.length - 1, currentQuestion + 1))}
                className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700"
              >
                Next
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}