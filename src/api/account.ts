import { api } from './client'
import type { PaginatedRedemptions, User } from './types'

export async function getMe(): Promise<User> {
  const { data } = await api.get<User>('/api/me')
  return data
}

export async function getRedemptions(params: {
  page: number
  limit: number
  status?: string
}): Promise<PaginatedRedemptions> {
  const { data } = await api.get<PaginatedRedemptions>('/api/redemptions', { params })
  return data
}
