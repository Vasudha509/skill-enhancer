import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import { Trophy, Medal, Award, Crown } from 'lucide-react'

export default function Leaderboard() {
  const { user } = useAuth()
  const [leaderboard, setLeaderboard] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLeaderboard()
  }, [])

  const fetchLeaderboard = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/gamification/leaderboard')
      
      if (response.data.ok) {
        setLeaderboard(response.data.leaderboard)
      }
    } catch (err) {
      console.error('Error fetching leaderboard:', err)
    } finally {
      setLoading(false)
    }
  }

  const getRankIcon = (index) => {
    if (index === 0) return <Crown className="h-6 w-6 text-yellow-500" />
    if (index === 1) return <Medal className="h-6 w-6 text-gray-400" />
    if (index === 2) return <Medal className="h-6 w-6 text-orange-600" />
    return <span className="text-gray-600 dark:text-gray-400 font-bold">#{index + 1}</span>
  }

  const getRankBg = (index) => {
    if (index === 0) return 'bg-gradient-to-r from-yellow-400 to-yellow-500'
    if (index === 1) return 'bg-gradient-to-r from-gray-300 to-gray-400'
    if (index === 2) return 'bg-gradient-to-r from-orange-400 to-orange-500'
    return 'bg-white dark:bg-gray-800'
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
        <Trophy className="h-6 w-6 text-yellow-600" />
        Top Learners
      </h2>

      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="text-center py-8 text-gray-600 dark:text-gray-400">
          <Award className="h-16 w-16 mx-auto mb-4 opacity-50" />
          <p>No rankings yet. Be the first to earn XP!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {leaderboard.map((student, index) => {
            const isCurrentUser = student.studentId === user.studentId

            return (
              <div
                key={student.studentId}
                className={`${getRankBg(index)} rounded-lg p-4 ${
                  isCurrentUser ? 'ring-2 ring-primary-500' : ''
                } ${index < 3 ? 'text-white' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 flex items-center justify-center">
                      {getRankIcon(index)}
                    </div>
                    <div>
                      <div className={`font-bold ${index >= 3 ? 'text-gray-900 dark:text-white' : ''}`}>
                        {student.name}
                        {isCurrentUser && (
                          <span className={`ml-2 text-sm ${
                            index < 3 ? 'opacity-90' : 'text-primary-600'
                          }`}>
                            (You)
                          </span>
                        )}
                      </div>
                      <div className={`text-sm ${
                        index < 3 ? 'opacity-90' : 'text-gray-600 dark:text-gray-400'
                      }`}>
                        {student.rank}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-2xl font-bold ${
                      index >= 3 ? 'text-gray-900 dark:text-white' : ''
                    }`}>
                      {student.totalXP}
                    </div>
                    <div className={`text-sm ${
                      index < 3 ? 'opacity-90' : 'text-gray-600 dark:text-gray-400'
                    }`}>
                      XP
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-6 p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
        <div className="text-center text-purple-700 dark:text-purple-400">
          <Trophy className="h-8 w-8 mx-auto mb-2" />
          <p className="font-semibold">Compete with your peers!</p>
          <p className="text-sm mt-1">Complete quizzes and learning paths to climb the ranks</p>
        </div>
      </div>
    </div>
  )
}