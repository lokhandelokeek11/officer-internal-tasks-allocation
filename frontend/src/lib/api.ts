import axios from 'axios'

const TOKEN_KEY = 'officetrack_token'

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token: string, remember: boolean): void {
  try {
    clearAuthToken()
    const storage = remember ? window.localStorage : window.sessionStorage
    storage.setItem(TOKEN_KEY, token)
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
    window.sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:4000/api'),
  withCredentials: true,
})

api.interceptors.request.use((requestConfig) => {
  const token = getAuthToken()
  if (token) {
    requestConfig.headers.Authorization = `Bearer ${token}`
  }
  return requestConfig
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? ''
      if (!url.includes('/auth/login')) {
        clearAuthToken()
      }
    }
    return Promise.reject(error)
  },
)

export async function getData<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await api.get(url, { params })
  return response.data.data as T
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message
    if (typeof message === 'string' && message.trim()) return message
    if (error.response?.status === 429) return 'Too many attempts. Please wait and try again.'
  }
  return 'Something went wrong. Please try again.'
}
