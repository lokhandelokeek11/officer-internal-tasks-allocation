import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
})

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
