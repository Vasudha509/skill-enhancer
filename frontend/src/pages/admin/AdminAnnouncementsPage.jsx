import { useState, useEffect } from 'react'
import adminApi from '../../services/adminApi'
import AdminLayout from '../../components/admin/AdminLayout'
import toast from 'react-hot-toast'
import {
  Megaphone, Loader, PlusCircle, Trash2, Info, AlertTriangle, Play, Square, Globe
} from 'lucide-react'

const TYPE_OPTIONS = ['info', 'warning', 'quiz_live', 'quiz_closed', 'general']
const TYPE_STYLES = {
  info: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  quiz_live: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  quiz_closed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  general: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-300',
}
const TYPE_ICONS = { info: Info, warning: AlertTriangle, quiz_live: Play, quiz_closed: Square, general: Globe }

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: '', message: '', type: 'general', targetAudience: 'all',
  })

  useEffect(() => { fetchAnnouncements() }, [])

  const fetchAnnouncements = async () => {
    setLoading(true)
    try {
      const res = await adminApi.get('/api/admin/students/announcements')
      if (res.data.ok) setAnnouncements(res.data.announcements)
    } catch { toast.error('Failed to load announcements.') }
    finally { setLoading(false) }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.message.trim()) return toast.error('Title and message required.')
    setSaving(true)
    try {
      const res = await adminApi.post('/api/admin/students/announcements', form)
      if (res.data.ok) {
        toast.success('Announcement created!')
        setShowForm(false)
        setForm({ title: '', message: '', type: 'general', targetAudience: 'all' })
        fetchAnnouncements()
      }
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create.') }
    finally { setSaving(false) }
  }

  const handleDelete = async (announcementId) => {
    if (!window.confirm('Delete this announcement?')) return
    try {
      const res = await adminApi.delete(`/api/admin/students/announcements/${announcementId}`)
      if (res.data.ok) { toast.success('Deleted.'); fetchAnnouncements() }
    } catch { toast.error('Failed to delete.') }
  }

  const timeAgo = (date) => {
    const s = Math.floor((Date.now() - new Date(date)) / 1000)
    if (s < 60) return 'Just now'
    if (s < 3600) return `${Math.floor(s / 60)}m ago`
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`
    return `${Math.floor(s / 86400)}d ago`
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <Megaphone className="h-7 w-7 text-indigo-600" />
            Announcements
          </h1>
          <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 text-sm font-medium">
            <PlusCircle className="h-4 w-4" /> New
          </button>
        </div>

        {/* Create Form */}
        {showForm && (
          <form onSubmit={handleCreate} className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700 mb-6 space-y-4">
            <h3 className="font-bold text-neutral-900 dark:text-white">Create Announcement</h3>
            <input type="text" placeholder="Title *" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
            <textarea placeholder="Message *" value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} rows={3} required className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white resize-none" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white">
                {TYPE_OPTIONS.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select>
              <select value={form.targetAudience} onChange={e => setForm({ ...form, targetAudience: e.target.value })} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white">
                <option value="all">All Students</option>
                <option value="specific">Specific Students</option>
              </select>
            </div>
            <button type="submit" disabled={saving} className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 font-medium">
              {saving ? 'Creating...' : 'Create Announcement'}
            </button>
          </form>
        )}

        {/* List */}
        {loading ? (
          <div className="flex justify-center py-16"><Loader className="h-8 w-8 text-indigo-600 animate-spin" /></div>
        ) : announcements.length === 0 ? (
          <div className="text-center py-16">
            <Megaphone className="h-12 w-12 mx-auto mb-3 text-neutral-300" />
            <p className="text-neutral-500">No announcements yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {announcements.map((a) => {
              const Icon = TYPE_ICONS[a.type] || Globe
              return (
                <div key={a.announcementId} className="bg-white dark:bg-neutral-800 rounded-xl shadow p-5 border border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <Icon className="h-5 w-5 text-neutral-400 shrink-0" />
                        <h3 className="font-semibold text-neutral-900 dark:text-white">{a.title}</h3>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${TYPE_STYLES[a.type] || TYPE_STYLES.general}`}>
                          {a.type.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-2 whitespace-pre-line">{a.message}</p>
                      <div className="flex items-center gap-4 text-xs text-neutral-400">
                        <span>{timeAgo(a.createdAt)}</span>
                        <span className="capitalize">Audience: {a.targetAudience}</span>
                        {a.readBy && <span>{a.readBy.length} read</span>}
                      </div>
                    </div>
                    <button onClick={() => handleDelete(a.announcementId)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors shrink-0">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
