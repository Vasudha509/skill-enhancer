import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import { Award, Lock } from 'lucide-react'

const ALL_BADGES = [
  { key: 'first_quiz', name: 'First Quiz', icon: '🎯', description: 'Complete your first quiz' },
  { key: 'quiz_master', name: 'Quiz Master', icon: '🏆', description: 'Complete 10 quizzes' },
  { key: 'perfect_score', name: 'Perfect Score', icon: '💯', description: 'Get 100% on a quiz' },
  { key: 'week_warrior', name: 'Week Warrior', icon: '🔥', description: 'Maintain 7-day streak' },
  { key: 'month_master', name: 'Month Master', icon: '📅', description: 'Maintain 30-day streak' },
  { key: 'early_bird', name: 'Early Bird', icon: '🌅', description: 'Complete 5 morning sessions' },
  { key: 'night_owl', name: 'Night Owl', icon: '🦉', description: 'Complete 5 evening sessions' },
  { key: 'fast_learner', name: 'Fast Learner', icon: '⚡', description: 'Complete 5 topics in one day' },
  { key: 'comeback_kid', name: 'Comeback Kid', icon: '💪', description: 'Improve weak area by 30%' },
  { key: 'path_completer', name: 'Path Completer', icon: '🛤️', description: 'Complete a learning path' }
]

export default function BadgesDisplay() {
  const { user } = useAuth()
  const [badges, setBadges] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchBadges()
  }, [user])

  const fetchBadges = async () => {
    try {
      const response = await axios.get(`http://localhost:3001/api/gamification/badges/${user.studentId}`)
      
      if (response.data.ok) {
        setBadges(response.data.badges)
      }
    } catch (err) {
      console.error('Error fetching badges:', err)
    } finally {
      setLoading(false)
    }
  }

  const earnedBadgeNames = badges.map(b => b.badgeName)

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
        <Award className="h-6 w-6 text-yellow-600" />
        Badges & Achievements
      </h2>

      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {ALL_BADGES.map((badge) => {
            const isEarned = earnedBadgeNames.includes(badge.name)
            const earnedBadge = badges.find(b => b.badgeName === badge.name)

            return (
              <div
                key={badge.key}
                className={`relative p-4 rounded-lg border-2 transition-all ${
                  isEarned
                    ? 'border-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 shadow-lg transform hover:scale-105'
                    : 'border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 opacity-50'
                }`}
              >
                <div className="text-center">
                  <div className="text-4xl mb-2 filter">
                    {isEarned ? badge.icon : <Lock className="h-10 w-10 mx-auto text-gray-400" />}
                  </div>
                  <div className="font-bold text-sm text-gray-900 dark:text-white mb-1">
                    {badge.name}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    {badge.description}
                  </div>
                  {isEarned && earnedBadge && (
                    <div className="text-xs text-yellow-600 dark:text-yellow-400 mt-2">
                      Earned: {new Date(earnedBadge.earnedDate).toLocaleDateString()}
                    </div>
                  )}
                </div>

                {isEarned && (
                  <div className="absolute top-0 right-0 -mt-2 -mr-2">
                    <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs">✓</span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
          <Award className="h-5 w-5" />
          <span className="font-semibold">
            {badges.length} / {ALL_BADGES.length} Badges Earned
          </span>
        </div>
      </div>
    </div>
  )
}