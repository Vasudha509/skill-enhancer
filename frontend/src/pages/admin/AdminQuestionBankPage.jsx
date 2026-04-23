import { useState, useEffect } from 'react'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  Database, Loader, Search, PlusCircle, Trash2,
  Upload, Filter, ChevronLeft, ChevronRight
} from 'lucide-react'

const DIFFICULTY_OPTIONS = ['easy', 'medium', 'hard']

export default function AdminQuestionBankPage() {
  const [questions, setQuestions] = useState([])
  const [subjects, setSubjects] = useState([])
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [topicFilter, setTopicFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, pages: 1 })
  const [showAddForm, setShowAddForm] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [newQ, setNewQ] = useState({
    question: '', options: ['', '', '', ''], correctAnswer: 0,
    explanation: '', subject: '', topic: '', difficulty: 'medium', marks: 1, tags: '',
  })
  const [uploadForm, setUploadForm] = useState({ subject: '', topic: '', file: null })
  const [saving, setSaving] = useState(false)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchQuestions() }, [page, subjectFilter, topicFilter, difficultyFilter])

  const fetchQuestions = async () => {
    setLoading(true)
    try {
      const params = { page, limit: 30 }
      if (search) params.search = search
      if (subjectFilter) params.subject = subjectFilter
      if (topicFilter) params.topic = topicFilter
      if (difficultyFilter) params.difficulty = difficultyFilter
      const res = await adminApi.get('/api/admin/quizzes/question-bank', { params })
      if (res.data.ok) {
        setQuestions(res.data.questions)
        setSubjects(res.data.subjects || [])
        setTopics(res.data.topics || [])
        setPagination(res.data.pagination)
      }
    } catch { toast.error('Failed to load questions.') }
    finally { setLoading(false) }
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newQ.question.trim() || !newQ.subject.trim() || !newQ.topic.trim()) {
      return toast.error('Question, subject, and topic are required.')
    }
    const filledOpts = newQ.options.filter(o => o.trim())
    if (filledOpts.length < 2) return toast.error('At least 2 options required.')
    setSaving(true)
    try {
      const res = await adminApi.post('/api/admin/quizzes/question-bank', {
        ...newQ,
        options: filledOpts,
        tags: newQ.tags ? newQ.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      })
      if (res.data.ok) {
        toast.success('Question added!')
        setShowAddForm(false)
        setNewQ({ question: '', options: ['', '', '', ''], correctAnswer: 0, explanation: '', subject: '', topic: '', difficulty: 'medium', marks: 1, tags: '' })
        fetchQuestions()
      }
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to add.') }
    finally { setSaving(false) }
  }

  const handleDelete = async (questionId) => {
    if (!window.confirm('Remove this question from the bank?')) return
    try {
      const res = await adminApi.delete(`/api/admin/quizzes/question-bank/${questionId}`)
      if (res.data.ok) { toast.success('Question removed.'); fetchQuestions() }
    } catch { toast.error('Failed to delete.') }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!uploadForm.file || !uploadForm.subject || !uploadForm.topic) {
      return toast.error('File, subject, and topic are required.')
    }
    setSaving(true)
    try {
      const formData = new FormData()
      formData.append('file', uploadForm.file)
      formData.append('subject', uploadForm.subject)
      formData.append('topic', uploadForm.topic)
      const res = await adminApi.post('/api/admin/quizzes/bulk-upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (res.data.ok) {
        toast.success(`${res.data.imported} questions imported!`)
        if (res.data.errors?.length) toast(`${res.data.errors.length} rows had errors`, { icon: '⚠️' })
        setShowUpload(false)
        setUploadForm({ subject: '', topic: '', file: null })
        fetchQuestions()
      }
    } catch (err) { toast.error(err.response?.data?.message || 'Upload failed.') }
    finally { setSaving(false) }
  }

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <Database className="h-7 w-7 text-indigo-600" />
            Question Bank
          </h1>
          <div className="flex gap-2">
            <button onClick={() => setShowUpload(!showUpload)} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 text-sm font-medium">
              <Upload className="h-4 w-4" /> CSV Upload
            </button>
            <button onClick={() => setShowAddForm(!showAddForm)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 text-sm font-medium">
              <PlusCircle className="h-4 w-4" /> Add Question
            </button>
          </div>
        </div>

        {/* CSV Upload Form */}
        {showUpload && (
          <form onSubmit={handleUpload} className="bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl p-6 border border-emerald-200 dark:border-emerald-800 mb-6 space-y-4">
            <h3 className="font-bold text-emerald-800 dark:text-emerald-300">Bulk CSV Upload</h3>
            <p className="text-sm text-emerald-700 dark:text-emerald-400">CSV columns: question, option1, option2, option3, option4, correctAnswer (0-based index), explanation, marks, difficulty</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input type="text" placeholder="Subject *" value={uploadForm.subject} onChange={e => setUploadForm({ ...uploadForm, subject: e.target.value })} required className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <input type="text" placeholder="Topic *" value={uploadForm.topic} onChange={e => setUploadForm({ ...uploadForm, topic: e.target.value })} required className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <input type="file" accept=".csv" onChange={e => setUploadForm({ ...uploadForm, file: e.target.files[0] })} required className="px-4 py-2 text-sm" />
            </div>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50">
              {saving ? 'Uploading...' : 'Upload'}
            </button>
          </form>
        )}

        {/* Add Question Form */}
        {showAddForm && (
          <form onSubmit={handleAdd} className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700 mb-6 space-y-4">
            <h3 className="font-bold text-neutral-900 dark:text-white">Add New Question</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input type="text" placeholder="Subject *" value={newQ.subject} onChange={e => setNewQ({ ...newQ, subject: e.target.value })} required className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <input type="text" placeholder="Topic *" value={newQ.topic} onChange={e => setNewQ({ ...newQ, topic: e.target.value })} required className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <select value={newQ.difficulty} onChange={e => setNewQ({ ...newQ, difficulty: e.target.value })} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white">
                {DIFFICULTY_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <textarea placeholder="Question text *" value={newQ.question} onChange={e => setNewQ({ ...newQ, question: e.target.value })} rows={2} required className="w-full px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white resize-none" />
            <div className="space-y-2">
              {newQ.options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="radio" name="qb-correct" checked={newQ.correctAnswer === i} onChange={() => setNewQ({ ...newQ, correctAnswer: i })} className="w-4 h-4 text-indigo-600" />
                  <input type="text" placeholder={`Option ${i + 1}`} value={opt} onChange={e => { const opts = [...newQ.options]; opts[i] = e.target.value; setNewQ({ ...newQ, options: opts }) }} className="flex-1 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white text-sm" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input type="text" placeholder="Explanation (optional)" value={newQ.explanation} onChange={e => setNewQ({ ...newQ, explanation: e.target.value })} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <input type="number" placeholder="Marks" value={newQ.marks} onChange={e => setNewQ({ ...newQ, marks: parseInt(e.target.value) || 1 })} min={1} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <input type="text" placeholder="Tags (comma-separated)" value={newQ.tags} onChange={e => setNewQ({ ...newQ, tags: e.target.value })} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
            </div>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50">{saving ? 'Saving...' : 'Add Question'}</button>
          </form>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
            <input type="text" placeholder="Search questions..." value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchQuestions()} className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white" />
          </div>
          <select value={subjectFilter} onChange={e => { setSubjectFilter(e.target.value); setPage(1) }} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm">
            <option value="">All Subjects</option>
            {subjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={topicFilter} onChange={e => { setTopicFilter(e.target.value); setPage(1) }} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm">
            <option value="">All Topics</option>
            {topics.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={difficultyFilter} onChange={e => { setDifficultyFilter(e.target.value); setPage(1) }} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm">
            <option value="">All Difficulties</option>
            {DIFFICULTY_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        {/* Questions List */}
        {loading ? (
          <div className="flex justify-center py-16"><Loader className="h-8 w-8 text-indigo-600 animate-spin" /></div>
        ) : questions.length === 0 ? (
          <div className="text-center py-16">
            <Database className="h-12 w-12 mx-auto mb-3 text-neutral-300" />
            <p className="text-neutral-500">No questions in the bank yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => (
              <div key={q.questionId} className="bg-white dark:bg-neutral-800 rounded-xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-neutral-900 dark:text-white mb-2">{q.question}</p>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {q.options.map((opt, i) => (
                        <span key={i} className={`text-xs px-2 py-1 rounded-lg ${i === q.correctAnswer ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold' : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'}`}>
                          {String.fromCharCode(65 + i)}) {opt}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-neutral-500">
                      <span className="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 px-2 py-0.5 rounded">{q.subject}</span>
                      <span className="bg-neutral-100 dark:bg-neutral-700 px-2 py-0.5 rounded">{q.topic}</span>
                      <span className={`px-2 py-0.5 rounded capitalize ${q.difficulty === 'easy' ? 'bg-green-50 text-green-600' : q.difficulty === 'hard' ? 'bg-red-50 text-red-600' : 'bg-yellow-50 text-yellow-600'}`}>{q.difficulty}</span>
                      <span>{q.marks} marks</span>
                    </div>
                  </div>
                  <button onClick={() => handleDelete(q.questionId)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors shrink-0">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="flex items-center justify-center gap-4 pt-4">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-700 disabled:opacity-30">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="text-sm text-neutral-600 dark:text-neutral-400">Page {page} of {pagination.pages}</span>
                <button onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page >= pagination.pages} className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-700 disabled:opacity-30">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
