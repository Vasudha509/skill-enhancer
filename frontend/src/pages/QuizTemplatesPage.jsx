import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import {
  BookTemplate,
  Plus,
  Play,
  Edit2,
  Trash2,
  Copy,
  Clock,
  Award,
  TrendingUp,
  Users,
  Search,
  Filter,
  Loader2,
  FileQuestion,
  CheckCircle,
  Star
} from 'lucide-react'

export default function QuizTemplatesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [templates, setTemplates] = useState([])
  const [myTemplates, setMyTemplates] = useState([])
  const [popularTemplates, setPopularTemplates] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterDifficulty, setFilterDifficulty] = useState('all')
  const [activeTab, setActiveTab] = useState('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    description: '',
    topic: '',
    difficulty: 'medium',
    questionCount: 10,
    timeLimit: 0,
    isPublic: false
  })

  useEffect(() => {
    if (user?.studentId) {
      fetchTemplates()
    }
  }, [user])

  const fetchTemplates = async () => {
    try {
      setLoading(true)
      console.log('📚 Fetching quiz templates...')

      const [allRes, myRes, popularRes] = await Promise.all([
        axios.get('http://localhost:3001/api/quiz-templates/all'),
        axios.get(`http://localhost:3001/api/quiz-templates/student/${user.studentId}`),
        axios.get('http://localhost:3001/api/quiz-templates/popular')
      ])

      console.log('✅ Templates loaded:', {
        all: allRes.data.templates?.length || 0,
        my: myRes.data.templates?.length || 0,
        popular: popularRes.data.templates?.length || 0
      })

      if (allRes.data.ok) setTemplates(allRes.data.templates || [])
      if (myRes.data.ok) setMyTemplates(myRes.data.templates || [])
      if (popularRes.data.ok) setPopularTemplates(popularRes.data.templates || [])

    } catch (err) {
      console.error('❌ Error fetching templates:', err)
    } finally {
      setLoading(false)
    }
  }

  const createTemplate = async () => {
    if (!newTemplate.name.trim() || !newTemplate.topic.trim()) {
      alert('Please fill in template name and topic')
      return
    }

    try {
      setLoading(true)
      console.log('📝 Creating template:', newTemplate)

      const response = await axios.post('http://localhost:3001/api/quiz-templates/create', {
        ...newTemplate,
        createdBy: user.studentId
      })

      if (response.data.ok) {
        console.log('✅ Template created:', response.data.templateId)
        alert('✅ Quiz template created successfully!')
        setShowCreateModal(false)
        setNewTemplate({
          name: '',
          description: '',
          topic: '',
          difficulty: 'medium',
          questionCount: 10,
          timeLimit: 0,
          isPublic: false
        })
        fetchTemplates()
      } else {
        alert('Failed to create template: ' + response.data.error)
      }
    } catch (err) {
      console.error('❌ Error creating template:', err)
      alert('Error creating template. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const useTemplate = async (templateId) => {
    try {
      console.log('🎯 Using template:', templateId)
      
      const response = await axios.post('http://localhost:3001/api/quiz-templates/use', {
        templateId,
        studentId: user.studentId
      })

      if (response.data.ok) {
        console.log('✅ Template usage recorded')
        // Navigate to quiz page with template data
        navigate('/quiz', { 
          state: { 
            templateId,
            topic: response.data.template.topic,
            difficulty: response.data.template.difficulty
          } 
        })
      }
    } catch (err) {
      console.error('❌ Error using template:', err)
    }
  }

  const deleteTemplate = async (templateId) => {
    if (!confirm('Are you sure you want to delete this template?')) return

    try {
      console.log('🗑️ Deleting template:', templateId)
      
      const response = await axios.delete(`http://localhost:3001/api/quiz-templates/${templateId}`)

      if (response.data.ok) {
        console.log('✅ Template deleted')
        alert('Template deleted successfully')
        fetchTemplates()
      }
    } catch (err) {
      console.error('❌ Error deleting template:', err)
      alert('Error deleting template')
    }
  }

  const duplicateTemplate = async (template) => {
    try {
      console.log('📋 Duplicating template:', template.templateId)
      
      const response = await axios.post('http://localhost:3001/api/quiz-templates/create', {
        name: `${template.name} (Copy)`,
        description: template.description,
        topic: template.topic,
        difficulty: template.difficulty,
        questionCount: template.questionCount,
        timeLimit: template.timeLimit,
        isPublic: false,
        createdBy: user.studentId
      })

      if (response.data.ok) {
        console.log('✅ Template duplicated')
        alert('Template duplicated successfully!')
        fetchTemplates()
      }
    } catch (err) {
      console.error('❌ Error duplicating template:', err)
      alert('Error duplicating template')
    }
  }

  const filteredTemplates = (activeTab === 'all' ? templates : 
                            activeTab === 'mine' ? myTemplates : 
                            popularTemplates).filter(t => {
    const matchesSearch = 
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.topic.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesDifficulty = filterDifficulty === 'all' || t.difficulty === filterDifficulty

    return matchesSearch && matchesDifficulty
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
              <BookTemplate className="h-10 w-10 text-primary-600" />
              Quiz Templates
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              Create, save, and reuse quiz configurations
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-6 py-3 rounded-soft font-medium shadow-lg hover:shadow-xl transition-all transform hover:scale-105 flex items-center gap-2"
          >
            <Plus className="h-5 w-5" />
            Create Template
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-neutral-200 dark:border-neutral-700">
          <nav className="flex gap-8">
            <button
              onClick={() => setActiveTab('all')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'all'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              All Templates ({templates.length})
            </button>
            <button
              onClick={() => setActiveTab('mine')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'mine'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              My Templates ({myTemplates.length})
            </button>
            <button
              onClick={() => setActiveTab('popular')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'popular'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Popular ({popularTemplates.length})
            </button>
          </nav>
        </div>

        {/* Search & Filters */}
        <div className="mb-6 flex gap-4 flex-wrap">
          <div className="flex-1 min-w-[300px] relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-neutral-400" />
            <select
              value={filterDifficulty}
              onChange={(e) => setFilterDifficulty(e.target.value)}
              className="px-4 py-2.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        {/* Templates Grid */}
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">Loading templates...</p>
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="text-center py-20">
            <FileQuestion className="h-20 w-20 text-neutral-400 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              {activeTab === 'mine' ? 'No Templates Yet' : 'No Templates Found'}
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400 mb-8">
              {activeTab === 'mine' 
                ? 'Create your first quiz template to get started!'
                : 'Try adjusting your search or filters'}
            </p>
            {activeTab === 'mine' && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-8 py-4 rounded-soft font-medium shadow-lg hover:shadow-xl transition-all"
              >
                Create Your First Template 🚀
              </button>
            )}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTemplates.map((template) => (
              <TemplateCard
                key={template.templateId}
                template={template}
                isOwner={template.createdBy === user.studentId}
                onUse={useTemplate}
                onDelete={deleteTemplate}
                onDuplicate={duplicateTemplate}
              />
            ))}
          </div>
        )}

        {/* Create Modal */}
        {showCreateModal && (
          <CreateTemplateModal
            template={newTemplate}
            setTemplate={setNewTemplate}
            onClose={() => setShowCreateModal(false)}
            onCreate={createTemplate}
            loading={loading}
          />
        )}
      </div>
    </div>
  )
}

// Template Card Component
function TemplateCard({ template, isOwner, onUse, onDelete, onDuplicate }) {
  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'easy':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
      case 'medium':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
      case 'hard':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
      default:
        return 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-400'
    }
  }

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-xl transition-all p-6 border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50 mb-2 line-clamp-2">
            {template.name}
          </h3>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 mb-3">
            {template.description || 'No description'}
          </p>
        </div>
        {isOwner && (
          <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-neutral-50 dark:bg-neutral-900/50 rounded-lg p-3">
          <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 text-xs mb-1">
            <FileQuestion className="h-3.5 w-3.5" />
            Questions
          </div>
          <div className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
            {template.questionCount}
          </div>
        </div>

        <div className="bg-neutral-50 dark:bg-neutral-900/50 rounded-lg p-3">
          <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 text-xs mb-1">
            <Clock className="h-3.5 w-3.5" />
            Time Limit
          </div>
          <div className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
            {template.timeLimit > 0 ? `${template.timeLimit}m` : 'None'}
          </div>
        </div>
      </div>

      {/* Topic & Difficulty */}
      <div className="flex items-center gap-2 mb-4">
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300">
          {template.topic}
        </span>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getDifficultyColor(template.difficulty)}`}>
          {template.difficulty}
        </span>
      </div>

      {/* Usage Stats */}
      {template.usageCount > 0 && (
        <div className="flex items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400 mb-4 pb-4 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {template.usageCount} uses
          </div>
          {template.averageScore && (
            <div className="flex items-center gap-1">
              <Award className="h-3.5 w-3.5" />
              {template.averageScore}% avg
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onUse(template.templateId)}
          className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2 rounded-soft font-medium transition-all flex items-center justify-center gap-2"
        >
          <Play className="h-4 w-4" />
          Start Quiz
        </button>
        
        {isOwner ? (
          <button
            onClick={() => onDelete(template.templateId)}
            className="px-3 py-2 bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 rounded-soft transition-all"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => onDuplicate(template)}
            className="px-3 py-2 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-soft transition-all"
          >
            <Copy className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}

// Create Template Modal
function CreateTemplateModal({ template, setTemplate, onClose, onCreate, loading }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6">
          Create Quiz Template
        </h2>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Template Name *
            </label>
            <input
              type="text"
              value={template.name}
              onChange={(e) => setTemplate({ ...template, name: e.target.value })}
              placeholder="e.g., Python Basics Quiz"
              className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Description
            </label>
            <textarea
              value={template.description}
              onChange={(e) => setTemplate({ ...template, description: e.target.value })}
              placeholder="Describe what this quiz covers..."
              rows={3}
              className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Topic *
              </label>
              <input
                type="text"
                value={template.topic}
                onChange={(e) => setTemplate({ ...template, topic: e.target.value })}
                placeholder="e.g., Python"
                className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Difficulty
              </label>
              <select
                value={template.difficulty}
                onChange={(e) => setTemplate({ ...template, difficulty: e.target.value })}
                className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Number of Questions
              </label>
              <input
                type="number"
                value={template.questionCount}
                onChange={(e) => setTemplate({ ...template, questionCount: parseInt(e.target.value) || 10 })}
                min="1"
                max="50"
                className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Time Limit (minutes, 0 = none)
              </label>
              <input
                type="number"
                value={template.timeLimit}
                onChange={(e) => setTemplate({ ...template, timeLimit: parseInt(e.target.value) || 0 })}
                min="0"
                max="120"
                className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isPublic"
              checked={template.isPublic}
              onChange={(e) => setTemplate({ ...template, isPublic: e.target.checked })}
              className="w-4 h-4 text-primary-600 border-neutral-300 rounded focus:ring-2 focus:ring-primary-500"
            />
            <label htmlFor="isPublic" className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Make this template public (others can use it)
            </label>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 rounded-soft font-medium transition-all"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={onCreate}
            disabled={loading || !template.name.trim() || !template.topic.trim()}
            className="flex-1 px-4 py-2 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white rounded-soft font-medium transition-all disabled:cursor-not-allowed"
          >
            {loading ? 'Creating...' : 'Create Template'}
          </button>
        </div>
      </div>
    </div>
  )
}