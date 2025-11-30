import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth() // ✅ Use 'user' instead of 'isAuthenticated'

  console.log('🔒 ProtectedRoute - User:', user)
  console.log('🔒 ProtectedRoute - Loading:', loading)

  // Show loading spinner while checking authentication
  if (loading) {
    console.log('⏳ ProtectedRoute - Still loading...')
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    )
  }

  // Redirect to login if not authenticated
  if (!user) {
    console.log('❌ ProtectedRoute - No user found, redirecting to /login')
    return <Navigate to="/login" replace />
  }

  console.log('✅ ProtectedRoute - User authenticated, rendering children')
  // Render protected content if authenticated
  return children
}