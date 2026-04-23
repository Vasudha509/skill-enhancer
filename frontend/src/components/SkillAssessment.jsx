import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'
import { 
  Brain, 
  Loader, 
  AlertCircle, 
  CheckCircle, 
  XCircle,
  Award,
  TrendingUp
} from 'lucide-react'

export default function SkillAssessment({ topic, onComplete, onSkip }) {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [quiz, setQuiz] = useState(null)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [step, setStep] = useState('intro') // intro, quiz, result

  const startAssessment = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.post('/api/assessment/start', {
        studentId: user.studentId,
        subjects: ['python', 'javascript', 'data-structures']
      })

      if (response.data.ok) {
        setQuiz(response.data.questions)
        setStep('quiz')
      } else {
        setError(response.data.error || 'Failed to generate assessment')
      }
    } catch (err) {
      console.error('Error generating assessment:', err)
      setError(err.response?.data?.error || 'Failed to generate assessment. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Store the OPTION INDEX (0-3), not the option text
  const handleAnswerChange = (questionIndex, optionIndex) => {
    setAnswers({
      ...answers,
      [questionIndex]: optionIndex
    })
  }

  const handleSubmitAssessment = async () => {
    setLoading(true)
    setError('')

    try {
      // answers are numeric option indices (0-3)
      const studentAnswers = quiz.map((_, idx) => answers[idx] ?? -1)

      const response = await api.post('/api/assessment/submit', {
        studentId: user.studentId,
        answers: studentAnswers,
        questions: quiz,
        subjects: ['python', 'javascript', 'data-structures']
      })

      if (response.data.ok) {
        const assessmentData = response.data.assessment
        const feedback = quiz.map((q, idx) => ({
          correct: studentAnswers[idx] === q.correctAnswer,
          correctAnswer: q.options[q.correctAnswer] || 'N/A'
        }))

        setResult({
          score: assessmentData.totalScore,
          detectedLevel: assessmentData.levelName || 'Intermediate',
          feedback
        })
        setStep('result')
      } else {
        setError('Failed to submit assessment')
      }
    } catch (err) {
      console.error('Error submitting assessment:', err)
      setError('Failed to submit assessment')
    } finally {
      setLoading(false)
    }
  }

  const completeAssessment = () => {
    onComplete(result.detectedLevel)
  }

  // Intro Screen
  if (step === 'intro') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 max-w-2xl mx-auto">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-primary-100 dark:bg-primary-900/30 rounded-full mb-6">
            <Brain className="h-10 w-10 text-primary-600" />
          </div>
          
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            Skill Assessment: {topic}
          </h2>
          
          <p className="text-lg text-gray-600 dark:text-gray-400 mb-8">
            Let's determine your current skill level with a quick 5-question quiz. 
            This helps us create the perfect learning path for you!
          </p>

          <div className="grid md:grid-cols-3 gap-4 mb-8 text-left">
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
              <div className="text-green-600 font-semibold mb-2">✓ Quick</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Only 5 questions, takes 3-5 minutes
              </div>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
              <div className="text-blue-600 font-semibold mb-2">✓ Smart</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                AI-powered level detection
              </div>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
              <div className="text-purple-600 font-semibold mb-2">✓ Personalized</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Get a customized learning path
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-400 text-red-700 dark:text-red-400 px-4 py-3 rounded flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-4 justify-center">
            <button
              onClick={startAssessment}
              disabled={loading}
              className="bg-primary-600 text-white px-8 py-3 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 font-medium"
            >
              {loading ? (
                <>
                  <Loader className="h-5 w-5 animate-spin" />
                  Loading...
                </>
              ) : (
                <>
                  <Brain className="h-5 w-5" />
                  Start Assessment
                </>
              )}
            </button>
            
            <button
              onClick={onSkip}
              className="border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 px-8 py-3 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 font-medium"
            >
              Skip & Choose Manually
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Quiz Screen
  if (step === 'quiz') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 max-w-3xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Skill Assessment Quiz
            </h2>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {Object.keys(answers).length} / {quiz.length} answered
            </span>
          </div>
          
          {/* Progress bar */}
          <div className="bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
            <div
              className="bg-primary-600 h-full transition-all duration-300"
              style={{ width: `${(Object.keys(answers).length / quiz.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="space-y-6">
          {quiz.map((q, idx) => (
            <div key={idx} className="border-b border-gray-200 dark:border-gray-700 pb-6 last:border-b-0">
              <div className="flex items-start gap-3 mb-4">
                <div className="flex-shrink-0 w-8 h-8 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center">
                  <span className="text-sm font-bold text-primary-600">{idx + 1}</span>
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 dark:text-white mb-3">
                    {q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((option, optIdx) => (
                      <label
                        key={optIdx}
                        className="flex items-center p-3 border border-gray-200 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                      >
                        <input
                          type="radio"
                          name={`question-${idx}`}
                          value={optIdx}
                          checked={answers[idx] === optIdx}
                          onChange={() => handleAnswerChange(idx, optIdx)}
                          className="mr-3 text-primary-600 focus:ring-primary-500"
                        />
                        <span className="text-gray-700 dark:text-gray-300">{option}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleSubmitAssessment}
          disabled={Object.keys(answers).length !== quiz.length || loading}
          className="w-full mt-6 bg-primary-600 text-white py-3 px-4 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
        >
          {loading ? (
            <>
              <Loader className="h-5 w-5 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              <CheckCircle className="h-5 w-5" />
              Submit Assessment
            </>
          )}
        </button>
      </div>
    )
  }

  // Result Screen
  if (step === 'result') {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <Award className="h-20 w-20 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Assessment Complete!
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-4">
            Your Score: <span className="font-bold text-primary-600">{result.score}%</span>
          </p>
          
          <div className="inline-flex items-center gap-2 bg-primary-100 dark:bg-primary-900/30 px-6 py-3 rounded-full">
            <TrendingUp className="h-5 w-5 text-primary-600" />
            <span className="font-semibold text-primary-700 dark:text-primary-400">
              Detected Level: {result.detectedLevel.charAt(0).toUpperCase() + result.detectedLevel.slice(1)}
            </span>
          </div>
        </div>

        <div className="space-y-4 mb-8">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Your Answers:</h3>
          {quiz.map((q, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-md border ${
                result.feedback[idx].correct
                  ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                  : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.feedback[idx].correct ? (
                  <CheckCircle className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-6 w-6 text-red-600 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 dark:text-white mb-1">
                    Question {idx + 1}
                  </p>
                  {!result.feedback[idx].correct && (
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      Correct answer: {result.feedback[idx].correctAnswer}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={completeAssessment}
          className="w-full bg-primary-600 text-white py-3 px-4 rounded-md hover:bg-primary-700 font-medium"
        >
          Continue to Learning Path
        </button>
      </div>
    )
  }

  return null
}