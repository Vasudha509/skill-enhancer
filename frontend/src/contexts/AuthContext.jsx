/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react' // ✅ Removed navigate import
import axios from 'axios'

const AuthContext = createContext()

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser))
      } catch (err) {
        console.error('Error parsing stored user:', err)
        localStorage.removeItem('user')
      }
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    try {
      const response = await axios.post('http://localhost:3001/api/registered-students/login', {
        email,
        password
      })

      if (response.data.ok) {
        const userData = {
          studentId: response.data.studentId,
          name: response.data.name,
          email: response.data.email
        }
        
        setUser(userData)
        localStorage.setItem('user', JSON.stringify(userData))
        
        console.log('✅ Login successful:', userData)
        // ✅ Removed navigate - will be handled in LoginPage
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
      const response = await axios.post('http://localhost:3001/api/registered-students/register', {
        name,
        email,
        password
      })

      if (response.data.ok) {
        const userData = {
          studentId: response.data.studentId,
          name: response.data.name,
          email: response.data.email
        }
        
        setUser(userData)
        localStorage.setItem('user', JSON.stringify(userData))
        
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
    localStorage.removeItem('user')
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