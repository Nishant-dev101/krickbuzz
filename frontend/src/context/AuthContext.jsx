import { useState } from 'react'
import { apiRequest } from '../api'
import { AuthContext } from './AuthContext.js'

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'))
  const [user, setUser] = useState(null)

  const authenticate = async (endpoint, credentials) => {
    const result = await apiRequest(`/api/auth/${endpoint}`, {
      method: 'POST',
      body: credentials,
    })
    localStorage.setItem('token', result.token)
    setToken(result.token)
    setUser(result.user)
  }

  const login = (credentials) => authenticate('login', credentials)

  const signup = (credentials) => authenticate('signup', credentials)

  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ token, user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
