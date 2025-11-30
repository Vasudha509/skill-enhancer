import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import {
  Trophy,
  Medal,
  Crown,
  TrendingUp,
  Award,
  Zap,
  Target,
  Star,
  Loader2,
  ChevronUp,
  ChevronDown,
  Minus
} from 'lucide-react'

export default function LeaderboardPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('global')
  const [globalLeaderboard, setGlobalLeaderboard] = useState([])
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState([])
  const [myRank, setMyRank] = useState(null)

  useEffect(() => {
    if (user?.studentId) {
      fetchLeaderboards()
    }
  }, [user])

  const fetchLeaderboards = async () => {
    try {
      setLoading(true)
      console.log('🏆 Fetching leaderboards...')

      const [globalRes, weeklyRes, myRankRes] = await Promise.all([
        axios.get('http://localhost:3001/api/leaderboard/global'),
        axios.get('http://localhost:3001/api/leaderboard/weekly'),
        axios.get(`http://localhost:3001/api/leaderboard/student/${user.studentId}`)
      ])

      console.log('✅ Leaderboards loaded:', {
        global: globalRes.data.leaderboard?.length || 0,
        weekly: weeklyRes.data.leaderboard?.length || 0,
        myRank: myRankRes.data.rank
      })

      if (globalRes.data.ok) setGlobalLeaderboard(globalRes.data.leaderboard || [])
      if (weeklyRes.data.ok) setWeeklyLeaderboard(weeklyRes.data.leaderboard || [])
      if (myRankRes.data.ok) setMyRank(myRankRes.data.rank)

    } catch (err) {
      console.error('❌ Error fetching leaderboards:', err)
    } finally {
      setLoading(false)
    }
  }

  const currentLeaderboard = activeTab === 'global' ? globalLeaderboard : weeklyLeaderboard

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center justify-center gap-3">
            <Trophy className="h-10 w-10 text-yellow-500" />
            Leaderboard
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400">
            Compete with students worldwide and climb the ranks!
          </p>
        </div>

        {/* My Rank Card */}
        {myRank && (
          <div className="bg-gradient-to-r from-primary-600 to-accent-600 rounded-2xl shadow-2xl p-6 mb-8 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-primary-100 mb-1">Your Rank</p>
                <div className="flex items-center gap-4">
                  <p className="text-4xl font-bold">#{myRank.globalRank || 'N/A'}</p>
                  {myRank.rankChange !== undefined && (
                    <RankBadge change={myRank.rankChange} />
                  )}
                </div>
              </div>
              <div className="text-right">
                <p className="text-primary-100 mb-1">Total XP</p>
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-yellow-300" />
                  <p className="text-3xl font-bold">{myRank.totalXP?.toLocaleString() || 0}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-primary-400/30">
              <StatItem
                icon={Target}
                label="Quizzes"
                value={myRank.quizzesTaken || 0}
              />
              <StatItem
                icon={Award}
                label="Badges"
                value={myRank.badgesEarned || 0}
              />
              <StatItem
                icon={TrendingUp}
                label="Streak"
                value={`${myRank.streak || 0} days`}
              />
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 border-b border-neutral-200 dark:border-neutral-700">
          <nav className="flex gap-8 justify-center">
            <button
              onClick={() => setActiveTab('global')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'global'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              🌍 All Time
            </button>
            <button
              onClick={() => setActiveTab('weekly')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'weekly'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400'
              }`}
            >
              📅 This Week
            </button>
          </nav>
        </div>

        {/* Leaderboard */}
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">Loading leaderboard...</p>
          </div>
        ) : currentLeaderboard.length === 0 ? (
          <div className="text-center py-20">
            <Trophy className="h-20 w-20 text-neutral-400 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
              No Rankings Yet
            </h3>
            <p className="text-neutral-600 dark:text-neutral-400">
              Start earning XP to appear on the leaderboard!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Top 3 Podium */}
            {currentLeaderboard.length >= 3 && (
              <div className="grid md:grid-cols-3 gap-4 mb-8">
                <PodiumCard student={currentLeaderboard[1]} rank={2} />
                <PodiumCard student={currentLeaderboard[0]} rank={1} />
                <PodiumCard student={currentLeaderboard[2]} rank={3} />
              </div>
            )}

            {/* Rest of Rankings */}
            {currentLeaderboard.slice(3).map((student, index) => (
              <RankCard
                key={student.studentId}
                student={student}
                rank={index + 4}
                isCurrentUser={student.studentId === user.studentId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Stat Item Component
function StatItem({ icon: IconComponent, label, value }) {
  return (
    <div className="text-center">
      <IconComponent className="h-5 w-5 mx-auto mb-1 text-primary-100" />
      <p className="text-xs text-primary-100 mb-1">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  )
}

// Rank Badge Component
function RankBadge({ change }) {
  if (change > 0) {
    return (
      <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-green-500/20 text-green-300">
        <ChevronUp className="h-4 w-4" />
        <span className="text-sm font-bold">+{change}</span>
      </div>
    )
  } else if (change < 0) {
    return (
      <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-red-500/20 text-red-300">
        <ChevronDown className="h-4 w-4" />
        <span className="text-sm font-bold">{change}</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-neutral-500/20 text-neutral-300">
      <Minus className="h-4 w-4" />
      <span className="text-sm font-bold">0</span>
    </div>
  )
}

// Podium Card Component (Top 3)
function PodiumCard({ student, rank }) {
  const getRankColor = () => {
    switch (rank) {
      case 1:
        return 'from-yellow-400 to-yellow-600'
      case 2:
        return 'from-gray-300 to-gray-500'
      case 3:
        return 'from-orange-400 to-orange-600'
      default:
        return 'from-neutral-400 to-neutral-600'
    }
  }

  const getRankIcon = () => {
    switch (rank) {
      case 1:
        return <Crown className="h-8 w-8 text-yellow-400" />
      case 2:
        return <Medal className="h-7 w-7 text-gray-400" />
      case 3:
        return <Medal className="h-7 w-7 text-orange-400" />
      default:
        return null
    }
  }

  const getHeight = () => {
    switch (rank) {
      case 1:
        return 'md:order-2 md:mt-0'
      case 2:
        return 'md:order-1 md:mt-8'
      case 3:
        return 'md:order-3 md:mt-12'
      default:
        return ''
    }
  }

  return (
    <div className={`${getHeight()} relative`}>
      <div className={`bg-gradient-to-br ${getRankColor()} rounded-2xl shadow-2xl p-6 text-white transform hover:scale-105 transition-all`}>
        <div className="text-center mb-4">
          {getRankIcon()}
          <p className="text-5xl font-bold mt-2">#{rank}</p>
        </div>

        <div className="text-center mb-4">
          <div className="w-16 h-16 bg-white rounded-full mx-auto mb-3 flex items-center justify-center">
            <span className="text-3xl">{student.name?.[0] || '👤'}</span>
          </div>
          <h3 className="font-bold text-lg mb-1">{student.name || 'Anonymous'}</h3>
          <p className="text-sm opacity-90">{student.email}</p>
        </div>

        <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Zap className="h-5 w-5 text-yellow-300" />
            <span className="text-2xl font-bold">{student.totalXP?.toLocaleString() || 0}</span>
          </div>
          <p className="text-xs text-center opacity-75">Total XP</p>
        </div>
      </div>
    </div>
  )
}

// Rank Card Component (Rank 4+)
function RankCard({ student, rank, isCurrentUser }) {
  return (
    <div className={`bg-white dark:bg-neutral-800 rounded-xl shadow-lg p-4 border-2 transition-all hover:shadow-xl ${
      isCurrentUser 
        ? 'border-primary-600 ring-2 ring-primary-600/20' 
        : 'border-neutral-200 dark:border-neutral-700'
    }`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 flex-1">
          {/* Rank */}
          <div className="text-center min-w-[3rem]">
            <p className={`text-2xl font-bold ${
              isCurrentUser 
                ? 'text-primary-600' 
                : 'text-neutral-600 dark:text-neutral-400'
            }`}>
              #{rank}
            </p>
          </div>

          {/* Avatar */}
          <div className="w-12 h-12 bg-gradient-to-br from-primary-400 to-accent-400 rounded-full flex items-center justify-center text-white font-bold">
            {student.name?.[0]?.toUpperCase() || '👤'}
          </div>

          {/* Info */}
          <div className="flex-1">
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50">
              {student.name || 'Anonymous'}
              {isCurrentUser && (
                <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300">
                  You
                </span>
              )}
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">{student.email}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-6">
          <div className="text-center">
            <div className="flex items-center gap-1 mb-1">
              <Zap className="h-4 w-4 text-yellow-500" />
              <p className="font-bold text-neutral-900 dark:text-neutral-50">
                {student.totalXP?.toLocaleString() || 0}
              </p>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">XP</p>
          </div>

          <div className="text-center hidden md:block">
            <div className="flex items-center gap-1 mb-1">
              <Target className="h-4 w-4 text-primary-600" />
              <p className="font-bold text-neutral-900 dark:text-neutral-50">
                {student.quizzesTaken || 0}
              </p>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">Quizzes</p>
          </div>

          <div className="text-center hidden md:block">
            <div className="flex items-center gap-1 mb-1">
              <Award className="h-4 w-4 text-accent-600" />
              <p className="font-bold text-neutral-900 dark:text-neutral-50">
                {student.badgesEarned || 0}
              </p>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">Badges</p>
          </div>
        </div>
      </div>
    </div>
  )
}