import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  PlusCircle, Trash2, Save, Loader, GripVertical, ArrowLeft, Calendar, Tag
} from 'lucide-react'

const DIFFICULTY_OPTIONS = ['easy', 'medium', 'hard']

function toDateTimeLocalValue(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const offsetMs = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}

function toUtcIsoFromLocal(value) {
  if (!value) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return undefined
  return date.toISOString()
}

export default function AdminEditQuizPage() {
  const { quizCode } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: '',
    subject: '',
    topic: '',
    difficulty: 'medium',
    timeLimit: 10,
    instructions: '',
    passingPercentage: 40,
    startTime: '',
    endTime: '',
    tags: '',
  })
  const [questions, setQuestions] = useState([])
  const [quizStatus, setQuizStatus] = useState('')

  useEffect(() => {
    fetchQuiz()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizCode])

  const fetchQuiz = async () => {
    try {
      setLoading(true)
      const res = await adminApi.get(`/api/admin/quizzes/${quizCode}`)
      if (res.data.ok) {
        const q = res.data.quiz
        setForm({
          title: q.title,
          subject: q.subject || '',
          topic: q.topic,
          difficulty: q.difficulty,
          timeLimit: q.timeLimit,
          instructions: q.instructions || '',
          passingPercentage: q.passingPercentage || 40,
          startTime: toDateTimeLocalValue(q.startTime),
          endTime: toDateTimeLocalValue(q.endTime),
          tags: q.tags?.join(', ') || '',
        })
        setQuestions(q.questions.map(qu => ({
          question: qu.question,
          options: qu.options,
          correctAnswer: qu.correctAnswer,
          explanation: qu.explanation || '',
          marks: qu.marks || 1,
        })))
        setQuizStatus(q.status)
      }
    } catch {
      toast.error('Failed to load quiz.')
      navigate('/admin/quizzes')
    } finally {
      setLoading(false)
    }
  }

  function createEmptyQuestion() {
    return { question: '', options: ['', '', '', ''], correctAnswer: 0, explanation: '', marks: 1 }
  }

  const addQuestion = () => setQuestions([...questions, createEmptyQuestion()])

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
    const opts = [...updated[qIndex].options]
    opts[oIndex] = value
    updated[qIndex] = { ...updated[qIndex], options: opts }
    setQuestions(updated)
  }

  const addOption = (qIndex) => {
    const updated = [...questions]
    if (updated[qIndex].options.length >= 6) return
    updated[qIndex] = { ...updated[qIndex], options: [...updated[qIndex].options, ''] }
    setQuestions(updated)
  }

  const removeOption = (qIndex, oIndex) => {
    const updated = [...questions]
    if (updated[qIndex].options.length <= 2) return
    const opts = updated[qIndex].options.filter((_, i) => i !== oIndex)
    let correct = updated[qIndex].correctAnswer
    if (correct >= opts.length) correct = 0
    updated[qIndex] = { ...updated[qIndex], options: opts, correctAnswer: correct }
    setQuestions(updated)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.topic.trim() || !form.subject.trim()) {
      toast.error('Title, subject, and topic are required.')
      return
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (!q.question.trim()) { toast.error(`Question ${i + 1} text is empty.`); return }
      if (q.options.filter(o => o.trim()).length < 2) { toast.error(`Question ${i + 1} needs at least 2 options.`); return }
    }

    if (form.startTime && form.endTime && new Date(form.endTime) <= new Date(form.startTime)) {
      toast.error('End time must be later than start time.')
      return
    }

    setSaving(true)
    try {
      const cleanedQuestions = questions.map(q => ({ ...q, options: q.options.filter(o => o.trim()) }))
      const payload = {
        ...form,
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        startTime: toUtcIsoFromLocal(form.startTime),
        endTime: toUtcIsoFromLocal(form.endTime),
        questions: cleanedQuestions,
      }
      const res = await adminApi.put(`/api/admin/quizzes/${quizCode}`, payload)
      if (res.data.ok) {
        toast.success('Quiz updated successfully!')
        navigate('/admin/quizzes')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update quiz.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-32">
          <Loader className="h-10 w-10 text-indigo-600 animate-spin" />
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <Link to="/admin/quizzes" className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors">
            <ArrowLeft className="h-5 w-5 text-neutral-500" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Edit Quiz</h1>
            <p className="text-sm text-neutral-500">Code: {quizCode} · Status: <span className="capitalize font-medium">{quizStatus}</span></p>
          </div>
        </div>

        {quizStatus === 'active' && (
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-6 text-sm text-amber-700 dark:text-amber-400">
            This quiz is currently active. Deactivate it before editing to prevent issues with ongoing attempts.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Quiz Details */}
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-8 border border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white mb-6">Quiz Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Quiz Title *</label>
                <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Subject *</label>
                <input type="text" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Topic *</label>
                <input type="text" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} required className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Difficulty</label>
                <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500">
                  {DIFFICULTY_OPTIONS.map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Time Limit (minutes) *</label>
                <input type="number" value={form.timeLimit} onChange={(e) => setForm({ ...form, timeLimit: parseInt(e.target.value) || 1 })} min={1} required className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Passing Percentage</label>
                <input type="number" value={form.passingPercentage} onChange={(e) => setForm({ ...form, passingPercentage: parseInt(e.target.value) || 40 })} min={0} max={100} className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="flex items-center gap-1 text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1"><Calendar className="h-4 w-4" /> Start Time</label>
                <input type="datetime-local" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="flex items-center gap-1 text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1"><Calendar className="h-4 w-4" /> End Time</label>
                <input type="datetime-local" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="md:col-span-2">
                <label className="flex items-center gap-1 text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1"><Tag className="h-4 w-4" /> Tags (comma-separated)</label>
                <input type="text" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500" placeholder="e.g. midterm, chapter-5, revision" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Instructions (optional)</label>
                <textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} rows={3} className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none" />
              </div>
            </div>
          </div>

          {/* Questions */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-neutral-900 dark:text-white">Questions ({questions.length})</h2>
              <button type="button" onClick={addQuestion} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors text-sm">
                <PlusCircle className="h-4 w-4" /> Add Question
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
                      <input type="number" value={q.marks} onChange={(e) => updateQuestion(qIndex, 'marks', parseInt(e.target.value) || 1)} min={1} className="w-16 px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    {questions.length > 1 && (
                      <button type="button" onClick={() => removeQuestion(qIndex)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Question Text *</label>
                    <textarea value={q.question} onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)} rows={2} required className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Options *</label>
                    <div className="space-y-2">
                      {q.options.map((opt, oIndex) => (
                        <div key={oIndex} className="flex items-center gap-2">
                          <input type="radio" name={`correct-${qIndex}`} checked={q.correctAnswer === oIndex} onChange={() => updateQuestion(qIndex, 'correctAnswer', oIndex)} className="w-4 h-4 text-indigo-600 focus:ring-indigo-500" />
                          <input type="text" value={opt} onChange={(e) => updateOption(qIndex, oIndex, e.target.value)} className="flex-1 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500" placeholder={`Option ${oIndex + 1}`} />
                          {q.options.length > 2 && (
                            <button type="button" onClick={() => removeOption(qIndex, oIndex)} className="p-1 text-red-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                          )}
                        </div>
                      ))}
                    </div>
                    {q.options.length < 6 && (
                      <button type="button" onClick={() => addOption(qIndex)} className="mt-2 text-indigo-600 hover:text-indigo-700 text-sm font-medium">+ Add Option</button>
                    )}
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">Select the radio button next to the correct answer.</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Explanation (optional)</label>
                    <input type="text" value={q.explanation} onChange={(e) => updateQuestion(qIndex, 'explanation', e.target.value)} className="w-full px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500" placeholder="Explain the correct answer..." />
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
            </div>
            <div className="flex items-center gap-4">
              <button type="submit" disabled={saving || quizStatus === 'active'} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50">
                {saving ? <Loader className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                Save Changes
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
