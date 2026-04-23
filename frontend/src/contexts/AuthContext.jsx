/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react'
import api from '../services/api'
import { clearAuthSession, getAuthUser, setAuthSession } from '../services/authStorage'

const AuthContext = createContext()

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const storedUser = getAuthUser()
    if (storedUser) {
      setUser(storedUser)
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    try {
      const response = await api.post('/api/auth/login', {
        email,
        password
      })

      if (response.data.ok) {
        const { token, studentId, name, email: userEmail } = response.data
        const userData = { studentId, name, email: userEmail, token }
        
        setUser(userData)
        setAuthSession({ user: userData, token })
        
        console.log('✅ Login successful:', userData)
        return { success: true, user: userData }
      } else {
        throw new Error(response.data.message || 'Login failed')
      }
    } catch (err) {
      console.error('❌ Login error:', err)
      throw err
    }
  }

  const register = async (name, email, password) => {
    try {
      const response = await api.post('/api/auth/register', {
        name,
        email,
        password
      })

      if (response.data.ok) {
        const { token, studentId, name: n, email: e } = response.data
        const userData = { studentId, name: n, email: e, token }
        
        setUser(userData)
        setAuthSession({ user: userData, token })
        
        console.log('✅ Registration successful:', userData)
        return { success: true, user: userData }
      } else {
        throw new Error(response.data.message || 'Registration failed')
      }
    } catch (err) {
      console.error('❌ Registration error:', err)
      throw err
    }
  }

  const logout = () => {
    setUser(null)
    clearAuthSession()
    console.log('✅ Logged out')
  }

  const value = {
    user,
    login,
    register,
    logout,
    loading
  }

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  )
}