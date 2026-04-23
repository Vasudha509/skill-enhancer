import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/AuthContext'
import { connectLiveQuizSocket, disconnectLiveQuizSocket } from '../services/liveQuizSocket'

export default function LiveQuizNotifications() {
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!user?.token) {
      disconnectLiveQuizSocket()
      return undefined
    }

    const socket = connectLiveQuizSocket(user.token)
    if (!socket) return undefined

    const handleStarted = (payload) => {
      toast.custom((t) => (
        <div className="max-w-md rounded-xl border border-blue-200 bg-white shadow-xl p-4">
          <p className="font-semibold text-neutral-900">{payload?.title || 'Live quiz'} has started</p>
          <p className="text-sm text-neutral-600 mt-1">Tap below to go directly to the quiz screen.</p>
          <button
            onClick={() => {
              toast.dismiss(t.id)
              navigate(payload?.redirectPath || `/live-quiz/${payload?.quizCode}`)
            }}
            className="mt-3 w-full rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-2 text-sm font-semibold"
          >
            Open Live Quiz
          </button>
        </div>
      ), { duration: 10000 })
    }

    socket.on('live_quiz_started', handleStarted)

    return () => {
      socket.off('live_quiz_started', handleStarted)
    }
  }, [navigate, user])

  return null
}
