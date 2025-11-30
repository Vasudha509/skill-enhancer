import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import {
  Award,
  Trophy,
  Star,
  Zap,
  Target,
  Book,
  Users,
  TrendingUp,
  Crown,
  Flame,
  CheckCircle,
  Lock,
  Loader2,
  Calendar,
  Gift
} from 'lucide-react'

export default function BadgesPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [badges, setBadges] = useState([])
  const [earnedBadges, setEarnedBadges] = useState([])
  const [activeTab, setActiveTab] = useState('all')

  useEffect(() => {
    if (user?.studentId) {
      fetchBadges()
    }
  }, [user])

  const fetchBadges = async () => {
    try {
      setLoading(true)
      console.log('🏅 Fetching badges...')

      const response = await axios.get(
        `http://localhost:3001/api/gamification/badges/${user.studentId}`
      )

      console.log('✅ Badges loaded:', {
        total: response.data.allBadges?.length || 0,
        earned: response.data.earnedBadges?.length || 0
      })

      if (response.data.ok) {
        setBadges(response.data.allBadges || [])
        setEarnedBadges(response.data.earnedBadges || [])
      }

    } catch (err) {
      console.error('❌ Error fetching badges:', err)
    } finally {
      setLoading(false)
    }
  }

  const filteredBadges = activeTab === 'all' 
    ? badges 
    : badges.filter(b => earnedBadges.some(e => e.badgeId === b.badgeId))

  const earnedCount = earnedBadges.length
  const totalCount = badges.length
  const progressPercentage = totalCount > 0 ? (earnedCount / totalCount) * 100 : 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center justify-center gap-3">
            <Award className="h-10 w-10 text-yellow-500" />
            Badges & Achievements
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400">
            Unlock achievements by completing challenges and milestones
          </p>
        </div>

        {/* Progress Card */}
        <div className="bg-gradient-to-r from-primary-600 to-accent-600 rounded-2xl shadow-2xl p-6 mb-8 text-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-primary-100 mb-1">Your Progress</p>
              <p className="text-4xl font-bold">
                {earnedCount} / {totalCount}
              </p>
            </div>
            <div className="text-right">
              <Trophy className="h-16 w-16 text-yellow-300 mb-2" />
              <p className="text-sm text-primary-100">
                {Math.round(progressPercentage)}% Complete
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-primary-400/30 rounded-full h-3 mb-4">
            <div
              className="bg-gradient-to-r from-yellow-300 to-yellow-500 h-3 rounded-full transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-primary-400/30">
            <StatItem
              icon={Star}
              label="Recent"
              value={earnedBadges.filter(b => {
                const earnedDate = new Date(b.earnedAt)
                const weekAgo = new Date()
                weekAgo.setDate(weekAgo.getDate() - 7)
                return earnedDate >= weekAgo
              }).length}
            />
            <StatItem
              icon={Crown}
              label="Rare"
              value={earnedBadges.filter(b => {
                const badge = badges.find(bd => bd.badgeId === b.badgeId)
                return badge?.rarity === 'rare' || badge?.rarity === 'legendary'
              }).length}
            />
            <StatItem
              icon={TrendingUp}
              label="This Month"
              value={earnedBadges.filter(b => {
                const earnedDate = new Date(b.earnedAt)
                const monthAgo = new Date()
                monthAgo.setMonth(monthAgo.getMonth() - 1)
                return earnedDate >= monthAgo
              }).length}
            />
          </div>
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
              All Badges ({totalCount})
            </button>
            <button
              onClick={() => setActiveTab('earned')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'earned'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Earned ({earnedCount})
            </button>
          </nav>
        </div>

        {/* Badges Grid */}
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">Loading badges...</p>
          </div>
        ) : filteredBadges.length === 0 ? (
          <div className="text-center py-20">
            <Award className="h-20 w-20 text-neutral-400 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              {activeTab === 'earned' ? 'No Badges Earned Yet' : 'No Badges Available'}
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400">
              {activeTab === 'earned' 
                ? 'Start earning XP and completing challenges to unlock badges!'
                : 'Check back later for new badges'}
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBadges.map((badge) => {
              const earned = earnedBadges.find(e => e.badgeId === badge.badgeId)
              return (
                <BadgeCard
                  key={badge.badgeId}
                  badge={badge}
                  earned={earned}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// Stat Item Component
function StatItem({ icon: Icon, label, value }) {
  return (
    <div className="text-center">
      <Icon className="h-5 w-5 mx-auto mb-1 text-primary-100" />
      <p className="text-xs text-primary-100 mb-1">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  )
}

// Badge Card Component
function BadgeCard({ badge, earned }) {
  const getRarityColor = () => {
    switch (badge.rarity) {
      case 'common':
        return 'from-gray-400 to-gray-600'
      case 'uncommon':
        return 'from-green-400 to-green-600'
      case 'rare':
        return 'from-blue-400 to-blue-600'
      case 'epic':
        return 'from-purple-400 to-purple-600'
      case 'legendary':
        return 'from-yellow-400 to-orange-600'
      default:
        return 'from-neutral-400 to-neutral-600'
    }
  }

  const getRarityBadge = () => {
    const colors = {
      common: 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-400',
      uncommon: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
      rare: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
      epic: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
      legendary: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
    }

    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[badge.rarity] || colors.common}`}>
        {badge.rarity?.toUpperCase() || 'COMMON'}
      </span>
    )
  }

  const getIcon = () => {
    const iconMap = {
      'First Quiz': Target,
      'Quiz Master': Trophy,
      'Speed Demon': Zap,
      'Bookworm': Book,
      'Team Player': Users,
      'Streak Master': Flame,
      'Perfect Score': Star,
      'Rising Star': TrendingUp,
      'Badge Collector': Gift
    }

    const IconComponent = iconMap[badge.name] || Award
    return <IconComponent className="h-12 w-12" />
  }

  return (
    <div className={`bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-2xl transition-all p-6 border-2 ${
      earned 
        ? 'border-primary-600 ring-2 ring-primary-600/20' 
        : 'border-neutral-200 dark:border-neutral-700 opacity-60'
    }`}>
      {/* Badge Icon */}
      <div className="relative mb-4">
        <div className={`w-24 h-24 mx-auto rounded-full bg-gradient-to-br ${getRarityColor()} flex items-center justify-center text-white shadow-xl ${
          earned ? 'animate-pulse' : 'grayscale'
        }`}>
          {earned ? getIcon() : <Lock className="h-12 w-12" />}
        </div>
        {earned && (
          <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2">
            <div className="bg-green-500 rounded-full p-1.5">
              <CheckCircle className="h-5 w-5 text-white" />
            </div>
          </div>
        )}
      </div>

      {/* Badge Info */}
      <div className="text-center mb-4">
        <div className="flex items-center justify-center gap-2 mb-2">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
            {badge.name}
          </h3>
          {getRarityBadge()}
        </div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {badge.description}
        </p>
      </div>

      {/* Requirements */}
      <div className="bg-neutral-100 dark:bg-neutral-700/50 rounded-xl p-4 mb-4">
        <p className="text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-2">
          Requirements:
        </p>
        <p className="text-sm text-neutral-900 dark:text-neutral-50">
          {badge.requirement || 'Complete specific challenges'}
        </p>
      </div>

      {/* Earned Info or XP Reward */}
      {earned ? (
        <div className="flex items-center justify-between text-sm pt-4 border-t border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
            <CheckCircle className="h-4 w-4" />
            <span className="font-medium">Earned</span>
          </div>
          <div className="flex items-center gap-1 text-neutral-600 dark:text-neutral-400">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(earned.earnedAt).toLocaleDateString()}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-700">
          <Zap className="h-4 w-4 text-yellow-500" />
          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
            +{badge.xpReward || 100} XP
          </span>
        </div>
      )}
    </div>
  )
}