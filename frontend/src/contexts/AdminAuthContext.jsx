/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react'
import adminApi from '../services/adminApi'

const AdminAuthContext = createContext()

export function useAdminAuth() {
  return useContext(AdminAuthContext)
}

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const storedAdmin = localStorage.getItem('admin')
    if (storedAdmin) {
      try {
        setAdmin(JSON.parse(storedAdmin))
      } catch {
        localStorage.removeItem('admin')
        localStorage.removeItem('adminToken')
        localStorage.removeItem('adminRefreshToken')
      }
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    const response = await adminApi.post('/api/admin/auth/login', { email, password })
    if (response.data.ok) {
      const { accessToken, refreshToken, adminId, name, email: adminEmail, role } = response.data
      const adminData = { adminId, name, email: adminEmail, role }
      setAdmin(adminData)
      localStorage.setItem('admin', JSON.stringify(adminData))
      localStorage.setItem('adminToken', accessToken)
      localStorage.setItem('adminRefreshToken', refreshToken)
      return { success: true, admin: adminData }
    }
    throw new Error(response.data.message || 'Login failed')
  }

  const register = async (name, email, password, secretKey) => {
    const response = await adminApi.post('/api/admin/auth/register', { name, email, password, secretKey })
    if (response.data.ok) {
      const { accessToken, refreshToken, adminId, name: n, email: e, role } = response.data
      const adminData = { adminId, name: n, email: e, role }
      setAdmin(adminData)
      localStorage.setItem('admin', JSON.stringify(adminData))
      localStorage.setItem('adminToken', accessToken)
      localStorage.setItem('adminRefreshToken', refreshToken)
      return { success: true, admin: adminData }
    }
    throw new Error(response.data.message || 'Registration failed')
  }

  const logout = async () => {
    try {
      await adminApi.post('/api/admin/auth/logout')
    } catch {
      // Ignore errors on logout
    }
    setAdmin(null)
    localStorage.removeItem('admin')
    localStorage.removeItem('adminToken')
    localStorage.removeItem('adminRefreshToken')
  }

  const value = { admin, login, register, logout, loading }

  return (
    <AdminAuthContext.Provider value={value}>
      {!loading && children}
    </AdminAuthContext.Provider>
  )
}
