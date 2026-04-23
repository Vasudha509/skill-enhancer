import { io } from 'socket.io-client'

let socket = null
let activeToken = null

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export function connectLiveQuizSocket(token) {
  if (!token) return null

  // Recreate socket when auth identity changes.
  if (socket && activeToken !== token) {
    socket.disconnect()
    socket = null
  }

  if (socket && activeToken === token) return socket

  socket = io(BASE_URL, {
    transports: ['websocket'],
    withCredentials: true,
    auth: { token },
  })

  activeToken = token

  return socket
}

export function getLiveQuizSocket() {
  return socket
}

export function disconnectLiveQuizSocket() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
  activeToken = null
}
