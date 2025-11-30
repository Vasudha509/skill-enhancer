import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import { Trophy, Star, TrendingUp, Zap } from 'lucide-react'

export default function XPDisplay({ compact = false }) {
  const { user } = useAuth()
  const [xpData, setXpData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchXPData()
  }, [user])

  const fetchXPData = async () => {
    try {
      const response = await axios.get(`http://localhost:3001/api/gamification/xp/${user.studentId}`)
      
      if (response.data.ok) {
        setXpData(response.data)
      }
    } catch (err) {
      console.error('Error fetching XP:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading || !xpData) return null

  // Compact version for navbar
  if (compact) {
    return (
      <div className="flex items-center gap-3 px-3 py-2 bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-yellow-600" />
          <span className="font-bold text-yellow-700 dark:text-yellow-400">
            Lv {xpData.xp.level}
          </span>
        </div>
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {xpData.xp.totalXP} XP
        </div>
      </div>
    )
  }

  // Full version for dashboard
  return (
    <div className="bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg shadow-lg p-6 text-white">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <div className="text-sm opacity-90">Level {xpData.xp.level}</div>
            <div className="text-2xl font-bold">{xpData.xp.rank}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold">{xpData.xp.totalXP}</div>
          <div className="text-sm opacity-90">Total XP</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="flex items-center gap-1">
            <Zap className="h-4 w-4" />
            {xpData.progress.currentLevelXP} / {xpData.progress.xpNeededForNextLevel} XP
          </span>
          <span>{xpData.progress.progressPercentage}%</span>
        </div>
        <div className="bg-white/20 rounded-full h-3 overflow-hidden">
          <div
            className="bg-gradient-to-r from-yellow-400 to-orange-400 h-full rounded-full transition-all duration-500"
            style={{ width: `${xpData.progress.progressPercentage}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-sm opacity-90">
        <span className="flex items-center gap-1">
          <TrendingUp className="h-4 w-4" />
          {xpData.progress.xpNeededForNextLevel - xpData.progress.currentLevelXP} XP to Level {xpData.xp.level + 1}
        </span>
        <span>🏅 {xpData.badgeCount} Badges</span>
      </div>
    </div>
  )
}