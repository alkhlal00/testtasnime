// API utility with automatic token injection
const API_BASE_URL = 'http://172.16.20.45:8081'

export function getToken() {
  return localStorage.getItem('auth_token')
}

export function getAuthHeaders() {
  const token = getToken()
  return {
    'accept': '*/*',
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

export async function apiFetch(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`

  const response = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {})
    }
  })

  if (response.status === 401) {
    // Token expired or invalid
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    window.location.href = '/login'
    throw new Error('Session expirée')
  }

  if (!response.ok) {
    const error = await response.text()
    throw new Error(error || `HTTP ${response.status}`)
  }

  return response
}

export async function apiGet(endpoint) {
  return apiFetch(endpoint, { method: 'GET' })
}

export async function apiPost(endpoint, data) {
  return apiFetch(endpoint, {
    method: 'POST',
    body: JSON.stringify(data)
  })
}

export async function apiPut(endpoint, data) {
  return apiFetch(endpoint, {
    method: 'PUT',
    body: JSON.stringify(data)
  })
}

export async function apiDelete(endpoint) {
  return apiFetch(endpoint, { method: 'DELETE' })
}


export async function apiPatch(endpoint, data) {
  return apiFetch(endpoint, {
    method: 'PATCH',
    body: JSON.stringify(data)
  })
}