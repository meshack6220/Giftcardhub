import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

export function getApiError(error: unknown): {
  code: string
  message: string
  retryAfter?: number
} {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      { error?: { code?: string; message?: string; retryAfter?: number } } | undefined
    if (data?.error) {
      return {
        code: data.error.code ?? 'SERVER_ERROR',
        message: data.error.message ?? 'Something went wrong. Please try again.',
        retryAfter: data.error.retryAfter,
      }
    }
    if (!error.response) {
      return {
        code: 'NETWORK_ERROR',
        message: 'We could not reach the server. Check your connection and retry.',
      }
    }
    return {
      code: 'SERVER_ERROR',
      message: 'Something went wrong on our end. Please try again.',
    }
  }
  return { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' }
}
