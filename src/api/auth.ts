import { api } from './client'
import type {
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  RegistrationResponse,
  ResetPasswordRequest,
  User,
  VerifyEmailRequest,
} from './types'

export async function login(payload: LoginRequest): Promise<User> {
  const { data } = await api.post<User>('/api/auth/login', payload)
  return data
}

export async function register(payload: RegisterRequest): Promise<RegistrationResponse> {
  const { data } = await api.post<RegistrationResponse>('/api/auth/register', payload)
  return data
}

export async function verifyEmail(payload: VerifyEmailRequest): Promise<User> {
  const { data } = await api.post<User>('/api/auth/verify-email', payload)
  return data
}

export async function resendVerification(email: string): Promise<void> {
  await api.post('/api/auth/resend-verification', { email })
}

export async function logout(): Promise<void> {
  await api.post('/api/auth/logout')
}

export async function requestPasswordReset(
  payload: ForgotPasswordRequest,
): Promise<void> {
  await api.post('/api/auth/forgot-password', payload)
}

export async function resetPassword(payload: ResetPasswordRequest): Promise<void> {
  await api.post('/api/auth/reset-password', payload)
}
