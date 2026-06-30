import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'

const AuthContext = createContext(null)
const API_BASE_URL = 'http://172.16.20.45:8081'

// Token helpers (consistent naming)
const getAccessToken = () => localStorage.getItem('auth_token')
const setAccessToken = (token) => localStorage.setItem('auth_token', token)
const getRefreshToken = () => localStorage.getItem('auth_refresh_token')
const setRefreshToken = (token) => localStorage.setItem('auth_refresh_token', token)
const clearTokens = () => {
  localStorage.removeItem('auth_token')
  localStorage.removeItem('auth_refresh_token')
  localStorage.removeItem('auth_user')
}

// Global refresh state (singleton across all apiFetch calls)
let isRefreshing = false
let refreshSubscribers = []

const onRefreshed = (token) => {
  refreshSubscribers.forEach((cb) => cb(token))
  refreshSubscribers = []
}

const addRefreshSubscriber = (cb) => {
  refreshSubscribers.push(cb)
}

// Standalone apiFetch that uses the auth context's token management
export const apiFetch = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`
  const token = getAccessToken()
  const isFormData = options.body instanceof FormData

  const headers = {
    'Accept': 'application/json',
    'Accept-Language': 'fr-FR,fr;q=0.7',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...(!isFormData && { 'Content-Type': 'application/json' }),
    ...options.headers
  }

  const doFetch = async (fetchHeaders) => {
    const response = await fetch(url, { ...options, headers: fetchHeaders })

    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      if (response.status === 401) {
        const error = new Error('AUTH_ERROR_401')
        error.status = 401
        throw error
      }
      if (response.status === 403) throw new Error('Accès refusé')
      if (response.status === 404) throw new Error('Ressource non trouvée')
      if (response.status === 409) throw new Error(`Conflit: ${errorText || 'Cette salle est déjà réservée sur ce créneau'}`)
      throw new Error(`Erreur ${response.status}: ${errorText || response.statusText}`)
    }

    if (response.status === 204) return null
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      return await response.json()
    }
    return null
  }

  try {
    return await doFetch(headers)
  } catch (error) {
    if (error.status === 401 && getRefreshToken()) {
      if (!isRefreshing) {
        isRefreshing = true
        try {
          const newToken = await doRefreshToken()
          isRefreshing = false
          onRefreshed(newToken)
          return await doFetch({ ...headers, 'Authorization': `Bearer ${newToken}` })
        } catch (refreshErr) {
          isRefreshing = false
          refreshSubscribers = []
          clearTokens()
          throw new Error('AUTH_ERROR_401')
        }
      } else {
        return new Promise((resolve, reject) => {
          addRefreshSubscriber(async (newToken) => {
            try {
              const result = await doFetch({ ...headers, 'Authorization': `Bearer ${newToken}` })
              resolve(result)
            } catch (err) {
              reject(err)
            }
          })
        })
      }
    }

    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Impossible de contacter le serveur. Vérifiez CORS ou la connexion.')
    }
    throw error
  }
}

/**
 * Download a file from the API as a blob.
 * Triggers a browser download with the given filename.
 */
export const apiDownloadFile = async (endpoint, filename) => {
  const token = localStorage.getItem('auth_token')
  
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'GET',
    headers: {
      ...(token && { 'Authorization': `Bearer ${token}` }),
    },
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error('AUTH_ERROR_401')
    if (response.status === 403) throw new Error('Accès refusé')
    if (response.status === 404) throw new Error('Ressource non trouvée')
    throw new Error(`Erreur ${response.status}: ${response.statusText}`)
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const doRefreshToken = async () => {
  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    clearTokens()
    throw new Error('NO_REFRESH_TOKEN')
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ refreshToken })
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      console.error('Refresh failed:', response.status, errorText)
      clearTokens()
      throw new Error('REFRESH_FAILED')
    }

    const data = await response.json()
    const newAccessToken = data.accessToken || data.token || data.access_token
    const newRefreshToken = data.refreshToken || data.refresh_token

    if (!newAccessToken) {
      clearTokens()
      throw new Error('NO_ACCESS_TOKEN')
    }

    setAccessToken(newAccessToken)
    if (newRefreshToken) setRefreshToken(newRefreshToken)
    return newAccessToken
  } catch (err) {
    if (err.message === 'NO_REFRESH_TOKEN' || err.message === 'REFRESH_FAILED') throw err
    console.error('Refresh error:', err)
    clearTokens()
    throw new Error('REFRESH_ERROR')
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const logoutTimerRef = useRef(null)

  // Decode JWT to check expiry
  const decodeToken = (token) => {
    try {
      const base64 = token.split('.')[1]
      const json = atob(base64.replace(/-/g, '+').replace(/_/g, '/'))
      return JSON.parse(json)
    } catch { return null }
  }

  const isTokenExpired = (token) => {
    const decoded = decodeToken(token)
    if (!decoded?.exp) return true
    return decoded.exp * 1000 < Date.now() + 60000 // 1 min buffer
  }

  const scheduleRefresh = useCallback((token) => {
    const decoded = decodeToken(token)
    if (!decoded?.exp) return
    const expiresIn = decoded.exp * 1000 - Date.now()
    const refreshIn = Math.max(expiresIn - 120000, 5000) // Refresh 2 min before expiry

    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current)
    logoutTimerRef.current = setTimeout(async () => {
      try {
        await doRefreshToken()
        const newToken = getAccessToken()
        if (newToken) scheduleRefresh(newToken)
      } catch {
        clearTokens()
        setUser(null)
      }
    }, refreshIn)
  }, [])

  useEffect(() => {
    const token = getAccessToken()
    const storedUser = localStorage.getItem('auth_user')
    if (token && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser)
        setUser(parsedUser)
        if (!isTokenExpired(token)) {
          scheduleRefresh(token)
        }
      } catch {
        clearTokens()
      }
    }
    setLoading(false)

    return () => {
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current)
    }
  }, [scheduleRefresh])

  const login = async (email, password) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    })

    if (!response.ok) {
      const error = await response.text().catch(() => 'Login failed')
      throw new Error(error || 'Email ou mot de passe incorrect')
    }

    const data = await response.json()

    // Handle multiple possible response formats
    const accessToken = data.accessToken || data.token || data.access_token || data.jwt
    const refreshToken = data.refreshToken || data.refresh_token

    // Construire l'objet user avec toutes les infos disponibles, y compris le rôle
    const userData = {
      id: data.userId || data.id || data.user?.id || null,
      email: data.email || email,
      name: data.name || data.user?.name || email,
      role: data.role || data.user?.role || data.roles?.[0] || null,
      // On peut aussi garder tout l'objet user si présent
      ...(data.user || {}),
    }

    // S'assurer que l'email et l'id sont bien définis
    if (!userData.id && data.userId) userData.id = data.userId
    if (!userData.email && email) userData.email = email

    if (!accessToken) {
      throw new Error('No token received from server')
    }

    setAccessToken(accessToken)
    if (refreshToken) setRefreshToken(refreshToken)
    localStorage.setItem('auth_user', JSON.stringify(userData))
    setUser(userData)
    scheduleRefresh(accessToken)

    return data
  }

  const logout = () => {
    clearTokens()
    setUser(null)
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current)
  }

  const isAuthenticated = !!user && !!getAccessToken()
  const userId = user?.id || null
  const userRole = user?.role || null

  return (
    <AuthContext.Provider value={{
      user,
      setUser,
      userId,           // ID utilisateur
      role: userRole,   // Rôle utilisateur
      isAuthenticated,
      login,
      logout,
      loading
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}