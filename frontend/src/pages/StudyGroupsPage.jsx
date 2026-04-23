import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import {
  Users,
  Plus,
  Search,
  MessageCircle,
  UserPlus,
  Book,
  Loader2,
  Calendar
} from 'lucide-react'

export default function StudyGroupsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [groups, setGroups] = useState([])
  const [myGroups, setMyGroups] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [activeTab, setActiveTab] = useState('all')
  const [newGroup, setNewGroup] = useState({
    name: '',
    description: '',
    topic: '',
    maxMembers: 10,
    isPublic: true
  })

  useEffect(() => {
    if (user?.studentId) {
      fetchGroups()
    }
  }, [user])

  const fetchGroups = async () => {
    try {
      setLoading(true)
      console.log('🔍 Fetching groups for:', user.studentId)

      const [allResponse, myResponse] = await Promise.all([
        api.get('/api/study-groups/all'),
        api.get(`/api/study-groups/student/${user.studentId}`)
      ])

      console.log('📦 All groups response:', allResponse.data)
      console.log('📦 My groups response:', myResponse.data)

      // ✅ Safe array handling
      if (allResponse.data.ok) {
        setGroups(allResponse.data.groups || []) // ✅ Default to empty array
      } else {
        setGroups([])
      }

      if (myResponse.data.ok) {
        setMyGroups(myResponse.data.groups || []) // ✅ Default to empty array
      } else {
        setMyGroups([])
      }

      console.log('✅ Groups loaded')
    } catch (err) {
      console.error('❌ Error fetching groups:', err)
      setGroups([]) // ✅ Set empty arrays on error
      setMyGroups([])
    } finally {
      setLoading(false)
    }
  }

  const createGroup = async () => {
    if (!newGroup.name.trim() || !newGroup.topic.trim()) {
      toast.success('Please fill in group name and topic')
      return
    }

    try {
      setLoading(true)
      console.log('📝 Creating group:', newGroup)

      const response = await api.post('/api/study-groups/create', {
        studentId: user.studentId, // ✅ Changed from createdBy
        groupName: newGroup.name,   // ✅ Changed from name to groupName
        description: newGroup.description,
        topic: newGroup.topic,
        maxMembers: newGroup.maxMembers,
        isPublic: newGroup.isPublic
      })

      if (response.data.ok) {
        console.log('✅ Group created:', response.data.groupId)
        toast.success('✅ Study group created successfully!')
        setShowCreateModal(false)
        setNewGroup({
          name: '',
          description: '',
          topic: '',
          maxMembers: 10,
          isPublic: true
        })
        fetchGroups()
      } else {
        toast.success('Failed to create group: ' + response.data.error)
      }
    } catch (err) {
      console.error('❌ Error creating group:', err)
      toast.success('Error creating group. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const joinGroup = async (groupId) => {
    try {
      console.log('🚪 Joining group:', groupId)

      const response = await api.post('/api/study-groups/join', {
        groupId,
        studentId: user.studentId
      })

      if (response.data.ok) {
        console.log('✅ Joined group successfully')
        toast.success('✅ Successfully joined the group!')
        fetchGroups()
      } else {
        toast.success('Failed to join group: ' + response.data.error)
      }
    } catch (err) {
      console.error('❌ Error joining group:', err)
      toast.success('Error joining group. Please try again.')
    }
  }

  const openGroupChat = (groupId, groupName) => {
    navigate(`/study-groups/${groupId}/chat`, { 
      state: { groupName } 
    })
  }

  const filteredGroups = (activeTab === 'all' ? groups : myGroups)
    .filter(group => {
      if (!group) return false // ✅ Check if group exists
      
      const searchLower = searchQuery.toLowerCase()
      const matchesSearch = 
        (group.name || '').toLowerCase().includes(searchLower) ||
        (group.topic || '').toLowerCase().includes(searchLower) ||
        (group.description || '').toLowerCase().includes(searchLower)
      
      return matchesSearch
    })

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
              <Users className="h-10 w-10 text-primary-600" />
              Study Groups
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400">
              Collaborate, learn, and grow together
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-6 py-3 rounded-soft font-medium shadow-lg hover:shadow-xl transition-all transform hover:scale-105 flex items-center gap-2"
          >
            <Plus className="h-5 w-5" />
            Create Group
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <StatCard
            icon={Users}
            label="Total Groups"
            value={groups.length}
            color="blue"
          />
          <StatCard
            icon={UserPlus}
            label="My Groups"
            value={myGroups.length}
            color="green"
          />
          <StatCard
            icon={MessageCircle}
            label="Active Today"
            value={groups.filter(g => g.activeToday).length}
            color="purple"
          />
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
              All Groups ({groups.length})
            </button>
            <button
              onClick={() => setActiveTab('mine')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'mine'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              My Groups ({myGroups.length})
            </button>
          </nav>
        </div>

        {/* Search */}
        <div className="mb-6 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search groups by name or topic..."
            className="w-full pl-10 pr-4 py-3 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
          />
        </div>

        {/* Groups Grid */}
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">Loading groups...</p>
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="text-center py-20">
            <Users className="h-20 w-20 text-neutral-400 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              {activeTab === 'mine' ? 'No Groups Yet' : 'No Groups Found'}
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400 mb-8">
              {activeTab === 'mine' 
                ? 'Join or create a study group to start collaborating!'
                : 'Try adjusting your search'}
            </p>
            {activeTab === 'mine' && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white px-8 py-4 rounded-soft font-medium shadow-lg hover:shadow-xl transition-all"
              >
                Create Your First Group 🚀
              </button>
            )}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGroups.map((group) => (
              <GroupCard
                key={group.groupId}
                group={group}
                isMember={myGroups.some(g => g.groupId === group.groupId)}
                onJoin={joinGroup}
                onOpenChat={openGroupChat}
              />
            ))}
          </div>
        )}

        {/* Create Modal */}
        {showCreateModal && (
          <CreateGroupModal
            group={newGroup}
            setGroup={setNewGroup}
            onClose={() => setShowCreateModal(false)}
            onCreate={createGroup}
            loading={loading}
          />
        )}
      </div>
    </div>
  )
}

// Stat Card Component
function StatCard({ icon: Icon, label, value, color }) {
  const colors = {
    blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    green: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    purple: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400'
  }

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-1">{label}</p>
          <p className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${colors[color]}`}>
          <Icon className="h-8 w-8" />
        </div>
      </div>
    </div>
  )
}

// Group Card Component
function GroupCard({ group, isMember, onJoin, onOpenChat }) {
  const memberPercentage = (group.memberCount / group.maxMembers) * 100

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-xl transition-all p-6 border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
              {group.name}
            </h3>
            {group.isPublic ? (
              <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                Public
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-xs bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300">
                Private
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 mb-3">
            {group.description || 'No description'}
          </p>
        </div>
      </div>

      {/* Topic */}
      <div className="flex items-center gap-2 mb-4">
        <Book className="h-4 w-4 text-primary-600" />
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300">
          {group.topic}
        </span>
      </div>

      {/* Members Progress */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="text-neutral-600 dark:text-neutral-400">Members</span>
          <span className="font-bold text-neutral-900 dark:text-neutral-50">
            {group.memberCount}/{group.maxMembers}
          </span>
        </div>
        <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-primary-600 to-accent-600 h-2 rounded-full transition-all duration-500"
            style={{ width: `${memberPercentage}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400 mb-4 pb-4 border-b border-neutral-200 dark:border-neutral-700">
        <div className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" />
          {new Date(group.createdAt).toLocaleDateString()}
        </div>
        {group.activeToday && (
          <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Active
          </div>
        )}
      </div>

      {/* Actions */}
      {isMember ? (
        <button
          onClick={() => onOpenChat(group.groupId, group.name)}
          className="w-full bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-soft font-medium transition-all flex items-center justify-center gap-2"
        >
          <MessageCircle className="h-4 w-4" />
          Open Chat
        </button>
      ) : (
        <button
          onClick={() => onJoin(group.groupId)}
          disabled={group.memberCount >= group.maxMembers}
          className="w-full bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white py-2.5 rounded-soft font-medium transition-all disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <UserPlus className="h-4 w-4" />
          {group.memberCount >= group.maxMembers ? 'Group Full' : 'Join Group'}
        </button>
      )}
    </div>
  )
}

// Create Group Modal
function CreateGroupModal({ group, setGroup, onClose, onCreate, loading }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6">
          Create Study Group
        </h2>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Group Name *
            </label>
            <input
              type="text"
              value={group.name}
              onChange={(e) => setGroup({ ...group, name: e.target.value })}
              placeholder="e.g., Python Study Group"
              className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Description
            </label>
            <textarea
              value={group.description}
              onChange={(e) => setGroup({ ...group, description: e.target.value })}
              placeholder="What will your group focus on?"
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
                value={group.topic}
                onChange={(e) => setGroup({ ...group, topic: e.target.value })}
                placeholder="e.g., Python"
                className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Max Members
              </label>
              <input
                type="number"
                value={group.maxMembers}
                onChange={(e) => setGroup({ ...group, maxMembers: parseInt(e.target.value) || 10 })}
                min="2"
                max="100"
                className="w-full px-4 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-soft focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isPublic"
              checked={group.isPublic}
              onChange={(e) => setGroup({ ...group, isPublic: e.target.checked })}
              className="w-4 h-4 text-primary-600 border-neutral-300 rounded focus:ring-2 focus:ring-primary-500"
            />
            <label htmlFor="isPublic" className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Make this group public (anyone can join)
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
            disabled={loading || !group.name.trim() || !group.topic.trim()}
            className="flex-1 px-4 py-2 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white rounded-soft font-medium transition-all disabled:cursor-not-allowed"
          >
            {loading ? 'Creating...' : 'Create Group'}
          </button>
        </div>
      </div>
    </div>
  )
}