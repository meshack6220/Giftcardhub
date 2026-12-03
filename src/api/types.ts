export type GiftCardStatus = 'valid' | 'redeemed' | 'expired' | 'invalid'

export interface GiftCardBrand {
  id: string
  name: string
  category: string
}

export interface GiftCard {
  status: GiftCardStatus
  value: number
  currency: string
  expiresAt: string
  brandId: string
}

export interface GiftCardLookupRequest {
  code: string
  brandId: string
}

export interface RedemptionRequest {
  code: string
  brandId: string
  destination: { type: 'wallet' } | { type: 'email'; email: string }
}

export interface RedemptionReceipt {
  redemptionId: string
  brandId: string
  amount: number
  currency: string
  newBalance: number
  redeemedAt: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest extends LoginRequest {
  name: string
}

export interface RegistrationResponse {
  id: string
  email: string
  name: string
  verificationRequired: boolean
}

export interface VerifyEmailRequest {
  email: string
  code: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export interface User {
  id: string
  email: string
  name: string
  walletBalance: number
  isVerified: boolean
}

export type RedemptionStatus = 'completed' | 'pending' | 'failed'

export interface Redemption {
  id: string
  brandId: string
  amount: number
  currency: string
  status: RedemptionStatus
  redeemedAt: string
  destination: string
}

export interface PaginatedRedemptions {
  items: Redemption[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiErrorResponse {
  error: {
    code: string
    message: string
    retryAfter?: number
  }
}
