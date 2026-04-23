import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  PlusCircle, Trash2, Save, Loader, GripVertical, Calendar, Tag
} from 'lucide-react'

const DIFFICULTY_OPTIONS = ['easy', 'medium', 'hard']

function toUtcIsoFromLocal(value) {
  if (!value) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return undefined
  return date.toISOString()
}

export default function AdminCreateQuizPage() {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: '',
    subject: '',
    topic: '',
    difficulty: 'medium',
    timeLimit: 10,
    instructions: '',
    startTime: '',
    endTime: '',
    passingPercentage: 40,
    tags: '',
  })
  const [questions, setQuestions] = useState([
    createEmptyQuestion()
  ])

  function createEmptyQuestion() {
    return {
      question: '',
      options: ['', '', '', ''],
      correctAnswer: 0,
      explanation: '',
      marks: 1,
    }
  }

  const addQuestion = () => {
    setQuestions([...questions, createEmptyQuestion()])
  }

  const removeQuestion = (index) => {
    if (questions.length <= 1) return
    setQuestions(questions.filter((_, i) => i !== index))
  }

  const updateQuestion = (index, field, value) => {
    const updated = [...questions]
    updated[index] = { ...updated[index], [field]: value }
    setQuestions(updated)
  }

  const updateOption = (qIndex, oIndex, value) => {
    const updated = [...questions]
    updated[qIndex].options[oIndex] = value
    setQuestions(updated)
  }

  const addOption = (qIndex) => {
    const updated = [...questions]
    if (updated[qIndex].options.length < 6) {
      updated[qIndex].options.push('')
      setQuestions(updated)
    }
  }

  const removeOption = (qIndex, oIndex) => {
    const updated = [...questions]
    if (updated[qIndex].options.length <= 2) return
    updated[qIndex].options.splice(oIndex, 1)
    // Adjust correctAnswer if needed
    if (updated[qIndex].correctAnswer >= updated[qIndex].options.length) {
      updated[qIndex].correctAnswer = 0
    }
    setQuestions(updated)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Validation
    if (!form.title.trim() || !form.subject.trim() || !form.topic.trim()) {
      toast.error('Title, subject, and topic are required.')
      return
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (!q.question.trim()) {
        toast.error(`Question ${i + 1} text is empty.`)
        return
      }
      const filledOptions = q.options.filter(o => o.trim())
      if (filledOptions.length < 2) {
        toast.error(`Question ${i + 1} needs at least 2 options.`)
        return
      }
    }

    if (form.startTime && form.endTime && new Date(form.endTime) <= new Date(form.startTime)) {
      toast.error('End time must be later than start time.')
      return
    }

    setSaving(true)
    try {
      // Clean options (remove empties)
      const cleanedQuestions = questions.map(q => ({
        ...q,
        options: q.options.filter(o => o.trim()),
      }))

      const payload = {
        ...form,
        questions: cleanedQuestions,
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        startTime: toUtcIsoFromLocal(form.startTime),
        endTime: toUtcIsoFromLocal(form.endTime),
        passingPercentage: form.passingPercentage || 40,
      }

      const res = await adminApi.post('/api/admin/quizzes', payload)

      if (res.data.ok) {
        toast.success('Quiz created successfully!')
        navigate('/admin/quizzes')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create quiz.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white mb-8">Create New Quiz</h1>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Quiz Info */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-8 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-6">Quiz Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Quiz Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Python Fundamentals Quiz"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Subject *</label>
                <input
                  type="text"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  required
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Computer Science"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Topic *</label>
                <input
                  type="text"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  required
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Python"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Difficulty</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                >
                  {DIFFICULTY_OPTIONS.map(d => (
                    <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Time Limit (minutes) *</label>
                <input
                  type="number"
                  value={form.timeLimit}
                  onChange={(e) => setForm({ ...form, timeLimit: parseInt(e.target.value) || 1 })}
                  min={1}
                  required
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Passing Percentage</label>
                <input
                  type="number"
                  value={form.passingPercentage}
                  onChange={(e) => setForm({ ...form, passingPercentage: parseInt(e.target.value) || 40 })}
                  min={0}
                  max={100}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  <Calendar className="inline h-4 w-4 mr-1" />Start Time (optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-xs text-neutral-400 mt-1">Leave empty for manual activation (draft)</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  <Calendar className="inline h-4 w-4 mr-1" />End Time (optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-xs text-neutral-400 mt-1">Quiz auto-closes at this time</p>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  <Tag className="inline h-4 w-4 mr-1" />Tags (comma-separated, optional)
                </label>
                <input
                  type="text"
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. midterm, important, practice"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Instructions (optional)</label>
                <textarea
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none"
                  placeholder="Any special instructions for students..."
                />
              </div>
            </div>
          </div>

          {/* Questions */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                Questions ({questions.length})
              </h2>
              <button
                type="button"
                onClick={addQuestion}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors text-sm"
              >
                <PlusCircle className="h-4 w-4" />
                Add Question
              </button>
            </div>

            {questions.map((q, qIndex) => (
              <div key={qIndex} className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <GripVertical className="h-5 w-5 text-neutral-400" />
                    <span className="font-bold text-neutral-900 dark:text-white">Question {qIndex + 1}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-neutral-500 dark:text-neutral-400">Marks:</label>
                      <input
                        type="number"
                        value={q.marks}
                        onChange={(e) => updateQuestion(qIndex, 'marks', parseInt(e.target.value) || 1)}
                        min={1}
                        className="w-16 px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeQuestion(qIndex)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Question Text *</label>
                    <textarea
                      value={q.question}
                      onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)}
                      rows={2}
                      required
                      className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none"
                      placeholder="Enter question..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Options *</label>
                    <div className="space-y-2">
                      {q.options.map((opt, oIndex) => (
                        <div key={oIndex} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${qIndex}`}
                            checked={q.correctAnswer === oIndex}
                            onChange={() => updateQuestion(qIndex, 'correctAnswer', oIndex)}
                            className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                            title="Mark as correct answer"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                            className="flex-1 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500"
                            placeholder={`Option ${oIndex + 1}`}
                          />
                          {q.options.length > 2 && (
                            <button
                              type="button"
                              onClick={() => removeOption(qIndex, oIndex)}
                              className="p-1 text-red-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {q.options.length < 6 && (
                      <button
                        type="button"
                        onClick={() => addOption(qIndex)}
                        className="mt-2 text-indigo-600 hover:text-indigo-700 text-sm font-medium"
                      >
                        + Add Option
                      </button>
                    )}
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      Select the radio button next to the correct answer.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Explanation (optional)</label>
                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) => updateQuestion(qIndex, 'explanation', e.target.value)}
                      className="w-full px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500"
                      placeholder="Explain the correct answer..."
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary & Submit */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700">
            <div className="flex flex-wrap items-center gap-6 mb-6 text-sm text-neutral-600 dark:text-neutral-400">
              <span>Questions: <strong className="text-neutral-900 dark:text-white">{questions.length}</strong></span>
              <span>Total Marks: <strong className="text-neutral-900 dark:text-white">{questions.reduce((s, q) => s + (q.marks || 1), 0)}</strong></span>
              <span>Time: <strong className="text-neutral-900 dark:text-white">{form.timeLimit} min</strong></span>
              <span>Pass: <strong className="text-neutral-900 dark:text-white">{form.passingPercentage}%</strong></span>
              <span>Status: <strong className={form.startTime ? (new Date(form.startTime) <= new Date() ? 'text-green-600' : 'text-blue-600') : 'text-yellow-600'}>{form.startTime ? (new Date(form.startTime) <= new Date() ? 'Active (immediate)' : 'Scheduled') : 'Draft'}</strong></span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50"
              >
                {saving ? <Loader className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                Create Quiz
              </button>
              <Link to="/admin/quizzes" className="px-6 py-3 border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors">
                Cancel
              </Link>
            </div>
          </div>
        </form>
      </div>
    </AdminLayout>
  )
}
