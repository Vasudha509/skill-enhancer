import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import {
  Brain,
  CheckCircle,
  Loader,
  ArrowRight,
  Target,
  Sparkles,
  Award,
  Trophy,
  Plus,
  X,
  BookOpen
} from 'lucide-react'

export default function InitialAssessmentPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState('intro') // intro, subjects, quiz, results
  const [subjects, setSubjects] = useState([]) // ✅ Array of subject strings
  const [currentSubject, setCurrentSubject] = useState('') // ✅ Input field value
  const [questions, setQuestions] = useState([])
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState([])
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState(null)

  // ✅ Add subject to list
  const addSubject = () => {
    const trimmedSubject = currentSubject.trim()
    
    if (!trimmedSubject) {
      toast.success('Please enter a subject name')
      return
    }
    
    if (subjects.includes(trimmedSubject)) {
      toast.success('Subject already added')
      return
    }
    
    if (subjects.length >= 5) {
      toast.success('Maximum 5 subjects allowed')
      return
    }
    
    setSubjects([...subjects, trimmedSubject])
    setCurrentSubject('')
  }

  // ✅ Remove subject from list
  const removeSubject = (subjectToRemove) => {
    setSubjects(subjects.filter(s => s !== subjectToRemove))
  }

  // ✅ Handle Enter key press
  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      addSubject()
    }
  }

  const startAssessment = async () => {
    if (subjects.length === 0) {
      toast.success('Please add at least one subject')
      return
    }

    try {
      setLoading(true)
      const response = await api.post('/api/assessment/start', {
        studentId: user.studentId,
        subjects: subjects
      })

      if (response.data.ok) {
        setQuestions(response.data.questions)
        setAnswers(new Array(response.data.questions.length).fill(null))
        setStep('quiz')
      }
    } catch (err) {
      console.error('Error starting assessment:', err)
      toast.success('Failed to start assessment')
    } finally {
      setLoading(false)
    }
  }

  const handleAnswer = (answerIndex) => {
    const newAnswers = [...answers]
    newAnswers[currentQuestion] = answerIndex
    setAnswers(newAnswers)
  }

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1)
    } else {
      submitAssessment()
    }
  }

  const submitAssessment = async () => {
    try {
      setLoading(true)
      const response = await api.post('/api/assessment/submit', {
        studentId: user.studentId,
        answers,
        questions,
        subjects: subjects
      })

      if (response.data.ok) {
        setResults(response.data.assessment)
        setStep('results')
      }
    } catch (err) {
      console.error('Error submitting assessment:', err)
      toast.success('Failed to submit assessment')
    } finally {
      setLoading(false)
    }
  }

  // ✅ INTRO STEP
  if (step === 'intro') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-gradient-to-br from-primary-500 to-accent-500 rounded-full mb-4">
              <Brain className="h-12 w-12 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              Welcome to SkillEnhancer! 🎓
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              Let's find your perfect starting level
            </p>
          </div>

          <div className="space-y-6 mb-8">
            <div className="flex items-start gap-4 p-4 bg-primary-50 dark:bg-primary-900/20 rounded-xl">
              <Target className="h-6 w-6 text-primary-600 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-1">
                  Personalized Assessment
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Tell us what subjects you want to learn and we'll assess your current level
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl">
              <Award className="h-6 w-6 text-green-600 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-1">
                  No Pressure
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  This helps us provide content that matches your expertise
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-purple-50 dark:bg-purple-900/20 rounded-xl">
              <Sparkles className="h-6 w-6 text-purple-600 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-1">
                  Adaptive Learning
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Your level will adjust based on your progress over time
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={() => setStep('subjects')}
            className="w-full bg-gradient-to-r from-primary-600 to-accent-600 text-white py-4 rounded-xl font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2"
          >
            Get Started
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    )
  }

  // ✅ NEW: SUBJECT INPUT STEP
  if (step === 'subjects') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 py-8 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-gradient-to-br from-primary-500 to-accent-500 rounded-full mb-4">
              <BookOpen className="h-12 w-12 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              What do you want to learn? 🎯
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              Enter the subjects or skills you want to enhance
            </p>
            <p className="text-sm text-neutral-500 dark:text-neutral-500 mt-2">
              Add 1-5 subjects (e.g., Python, JavaScript, Data Structures)
            </p>
          </div>

          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 mb-8">
            {/* Input Field */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Subject / Skill Name
              </label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={currentSubject}
                  onChange={(e) => setCurrentSubject(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="e.g., Python Programming"
                  maxLength={50}
                  className="flex-1 px-4 py-3 border-2 border-neutral-200 dark:border-neutral-700 rounded-xl focus:border-primary-500 dark:focus:border-primary-500 focus:outline-none bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50"
                />
                <button
                  onClick={addSubject}
                  disabled={!currentSubject.trim() || subjects.length >= 5}
                  className="px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all"
                >
                  <Plus className="h-5 w-5" />
                  Add
                </button>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">
                Press Enter or click Add to include the subject
              </p>
            </div>

            {/* Added Subjects List */}
            {subjects.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-3">
                  Your Subjects ({subjects.length}/5):
                </h3>
                <div className="space-y-2">
                  {subjects.map((subject, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-primary-50 dark:bg-primary-900/20 rounded-xl border-2 border-primary-200 dark:border-primary-800"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-500 flex items-center justify-center">
                          <span className="text-white font-bold text-sm">
                            {index + 1}
                          </span>
                        </div>
                        <span className="font-medium text-neutral-900 dark:text-neutral-50">
                          {subject}
                        </span>
                      </div>
                      <button
                        onClick={() => removeSubject(subject)}
                        className="p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg transition-all"
                        title="Remove subject"
                      >
                        <X className="h-5 w-5 text-red-600" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Examples */}
            {subjects.length === 0 && (
              <div className="mb-6 p-4 bg-neutral-50 dark:bg-neutral-900/50 rounded-xl">
                <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  💡 Examples:
                </p>
                <div className="flex flex-wrap gap-2">
                  {['Python', 'JavaScript', 'Data Structures', 'Web Development', 'Machine Learning'].map(example => (
                    <button
                      key={example}
                      onClick={() => setCurrentSubject(example)}
                      className="px-3 py-1 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-sm text-neutral-600 dark:text-neutral-400 hover:border-primary-500 hover:text-primary-600 transition-all"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-4">
              <button
                onClick={() => setStep('intro')}
                className="flex-1 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-50 py-4 rounded-xl font-bold hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-all"
              >
                Back
              </button>
              <button
                onClick={startAssessment}
                disabled={subjects.length === 0 || loading}
                className="flex-1 bg-gradient-to-r from-primary-600 to-accent-600 text-white py-4 rounded-xl font-bold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader className="h-5 w-5 animate-spin" />
                    Loading Questions...
                  </>
                ) : (
                  <>
                    Start Assessment
                    <ArrowRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ✅ QUIZ STEP
  if (step === 'quiz') {
    const question = questions[currentQuestion]
    const progress = ((currentQuestion + 1) / questions.length) * 100

    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 py-8 px-4">
        <div className="max-w-3xl mx-auto">
          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex justify-between text-sm text-neutral-600 dark:text-neutral-400 mb-2">
              <span>Question {currentQuestion + 1} of {questions.length}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-3">
              <div
                className="bg-gradient-to-r from-primary-500 to-accent-500 h-3 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Question Card */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8">
            <div className="mb-6">
              <span className="px-3 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-full text-sm font-medium">
                {question.topic}
              </span>
              <span className="ml-2 px-3 py-1 bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 rounded-full text-sm">
                {question.difficulty}
              </span>
            </div>

            <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-8">
              {question.question}
            </h2>

            <div className="space-y-3 mb-8">
              {question.options.map((option, index) => (
                <button
                  key={index}
                  onClick={() => handleAnswer(index)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    answers[currentQuestion] === index
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      answers[currentQuestion] === index
                        ? 'border-primary-500 bg-primary-500'
                        : 'border-neutral-300 dark:border-neutral-600'
                    }`}>
                      {answers[currentQuestion] === index && (
                        <CheckCircle className="h-4 w-4 text-white" />
                      )}
                    </div>
                    <span className="text-neutral-900 dark:text-neutral-50 font-medium">
                      {option}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={nextQuestion}
              disabled={answers[currentQuestion] === null || loading}
              className="w-full bg-gradient-to-r from-primary-600 to-accent-600 text-white py-4 rounded-xl font-bold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="h-5 w-5 animate-spin" />
                  Submitting...
                </>
              ) : currentQuestion < questions.length - 1 ? (
                <>
                  Next Question
                  <ArrowRight className="h-5 w-5" />
                </>
              ) : (
                <>
                  Submit Assessment
                  <CheckCircle className="h-5 w-5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ✅ RESULTS STEP
  if (step === 'results' && results) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-gradient-to-br from-green-400 to-blue-500 rounded-full mb-4 animate-bounce">
              <Trophy className="h-12 w-12 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
              Assessment Complete! 🎉
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              Your skill level has been determined
            </p>
          </div>

          <div className="bg-gradient-to-br from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 rounded-2xl p-8 mb-8 border-2 border-primary-200 dark:border-primary-800">
            <div className="text-center mb-4">
              <div className="text-6xl font-bold bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent mb-2">
                Level {results.initialLevel}
              </div>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
                {results.levelName}
              </div>
              <p className="text-neutral-600 dark:text-neutral-400">
                {results.description}
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <div className="p-4 bg-white/50 dark:bg-neutral-900/50 rounded-xl">
                <div className="flex justify-between items-center">
                  <span className="text-neutral-600 dark:text-neutral-400">Your Score</span>
                  <span className="text-2xl font-bold text-primary-600">
                    {results.totalScore}%
                  </span>
                </div>
              </div>
              <div className="p-4 bg-white/50 dark:bg-neutral-900/50 rounded-xl">
                <div className="flex justify-between items-center">
                  <span className="text-neutral-600 dark:text-neutral-400">Correct Answers</span>
                  <span className="text-lg font-bold text-green-600">
                    {results.correctCount}/{results.totalQuestions}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-8">
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-4 flex items-center gap-2">
              <Target className="h-5 w-5 text-primary-600" />
              Your Selected Subjects:
            </h3>
            <div className="flex flex-wrap gap-2 mb-6">
              {subjects.map((subject, index) => (
                <span 
                  key={index}
                  className="px-4 py-2 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-full text-sm font-medium"
                >
                  {subject}
                </span>
              ))}
            </div>

            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              What's Next:
            </h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <span className="text-neutral-600 dark:text-neutral-400">
                  Quizzes and content will match your Level {results.initialLevel}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <span className="text-neutral-600 dark:text-neutral-400">
                  Your level will adjust based on your performance
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <span className="text-neutral-600 dark:text-neutral-400">
                  Focus on: {subjects.join(', ')}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <span className="text-neutral-600 dark:text-neutral-400">
                  Time gaps are considered when evaluating progress
                </span>
              </li>
            </ul>
          </div>

          <button
            onClick={() => navigate('/dashboard')}
            className="w-full bg-gradient-to-r from-primary-600 to-accent-600 text-white py-4 rounded-xl font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2"
          >
            Start Learning
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    )
  }

  return null
}