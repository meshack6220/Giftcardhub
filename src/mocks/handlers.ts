import { delay, http, HttpResponse } from 'msw'
import type { Redemption, User } from '../api/types'

const demoUser: User = {
  id: 'user-demo',
  email: 'alex@example.com',
  name: 'Alex Morgan',
  walletBalance: 125,
  isVerified: true,
}

const sampleCards: Record<
  string,
  { value: number; currency: string; expiresAt: string; brandId: string }
> = {
  GIFT2025ABCD1234: {
    value: 50,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'steam',
  },
  REDEEMED12345678: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-06-30',
    brandId: 'amazon',
  },
  EXPIRED012345678: {
    value: 40,
    currency: 'USD',
    expiresAt: '2024-01-01',
    brandId: 'google-play',
  },
  RATELIMI12345678: {
    value: 75,
    currency: 'USD',
    expiresAt: '2027-08-15',
    brandId: 'razer-gold',
  },
  AMAZONDEMO0001: {
    value: 30,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'amazon',
  },
  GOOGLEPLAY0001: {
    value: 20,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'google-play',
  },
  RAZERGOLD0001: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'razer-gold',
  },
  APPLEGIFT0001: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'apple',
  },
  PLAYSTATION0001: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'playstation',
  },
  XBOXGIFT0001: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'xbox',
  },
  ROBLOXGIFT0001: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'roblox',
  },
  NETFLIXGIFT01: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'netflix',
  },
  SPOTIFYGIFT01: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'spotify',
  },
  NINTENDOGIFT01: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'nintendo-eshop',
  },
  WALMARTGIFT01: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'walmart',
  },
  OTHERGIFT0001: {
    value: 25,
    currency: 'USD',
    expiresAt: '2027-12-31',
    brandId: 'other',
  },
}

const redeemed = new Set<string>()
const users = new Map<
  string,
  { id: string; email: string; name: string; isVerified: boolean }
>()
let walletBalance = demoUser.walletBalance
let authenticatedUser: User | null = null
const history: Redemption[] = [
  {
    id: 'RDM-10482',
    brandId: 'steam',
    amount: 25,
    currency: 'USD',
    status: 'completed',
    redeemedAt: '2026-11-18T14:32:00Z',
    destination: 'Wallet',
  },
  {
    id: 'RDM-10391',
    brandId: 'amazon',
    amount: 40,
    currency: 'USD',
    status: 'completed',
    redeemedAt: '2026-10-04T09:15:00Z',
    destination: 'Email delivery',
  },
]

function cardResult(code: string, brandId: string) {
  const normalizedCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const card = sampleCards[normalizedCode]
  if (!card || card.brandId !== brandId) {
    return {
      status: 'invalid' as const,
      value: 0,
      currency: 'USD',
      expiresAt: '',
      brandId,
    }
  }
  if (redeemed.has(normalizedCode) || normalizedCode === 'REDEEMED12345678') {
    return { status: 'redeemed' as const, ...card }
  }
  if (new Date(card.expiresAt) < new Date())
    return { status: 'expired' as const, ...card }
  return { status: 'valid' as const, ...card }
}

export const handlers = [
  http.post('/api/giftcards/validate', async ({ request }) => {
    await delay(250)
    if (!authenticatedUser?.isVerified) {
      return HttpResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Sign in with a verified account to continue.',
          },
        },
        { status: 401 },
      )
    }
    const { code, brandId } = (await request.json()) as {
      code: string
      brandId: string
    }
    if (code.replace(/[^A-Z0-9]/g, '') === 'RATELIMI12345678') {
      return HttpResponse.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many attempts. Please wait before trying again.',
            retryAfter: 20,
          },
        },
        { status: 429 },
      )
    }
    return HttpResponse.json(cardResult(code, brandId))
  }),
  http.post('/api/giftcards/balance', async ({ request }) => {
    await delay(250)
    if (!authenticatedUser?.isVerified) {
      return HttpResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Sign in with a verified account to continue.',
          },
        },
        { status: 401 },
      )
    }
    const { code, brandId } = (await request.json()) as {
      code: string
      brandId: string
    }
    if (code.replace(/[^A-Z0-9]/g, '') === 'RATELIMI12345678') {
      return HttpResponse.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many attempts. Please wait before trying again.',
            retryAfter: 20,
          },
        },
        { status: 429 },
      )
    }
    return HttpResponse.json(cardResult(code, brandId))
  }),
  http.post('/api/giftcards/redeem', async ({ request }) => {
    await delay(300)
    if (!authenticatedUser?.isVerified) {
      return HttpResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Sign in with a verified account to continue.',
          },
        },
        { status: 401 },
      )
    }
    const { code, brandId, destination } = (await request.json()) as {
      code: string
      brandId: string
      destination: { type: 'wallet' } | { type: 'email'; email: string }
    }
    const status = cardResult(code, brandId)
    if (status.status !== 'valid') {
      return HttpResponse.json(
        {
          error: {
            code: String(status.status).toUpperCase(),
            message: `This gift card is ${status.status}.`,
          },
        },
        { status: 409 },
      )
    }
    redeemed.add(code.replace(/[^A-Z0-9]/g, ''))
    const newBalance =
      destination.type === 'wallet' ? (walletBalance += status.value) : walletBalance
    const redeemedAt = new Date().toISOString()
    const redemption = {
      redemptionId: `RDM-${Math.floor(10000 + Math.random() * 89999)}`,
      brandId,
      amount: status.value,
      currency: status.currency,
      newBalance,
      redeemedAt,
    }
    history.unshift({
      id: redemption.redemptionId,
      brandId,
      amount: redemption.amount,
      currency: redemption.currency,
      status: 'completed',
      redeemedAt,
      destination: destination.type === 'wallet' ? 'Wallet' : destination.email,
    })
    return HttpResponse.json(redemption)
  }),
  http.post('/api/auth/login', async ({ request }) => {
    await delay(200)
    const payload = (await request.json()) as { email: string }
    const existing = users.get(payload.email.toLowerCase())
    const user = existing
      ? {
          id: existing.id,
          email: existing.email,
          name: existing.name,
          walletBalance: 0,
          isVerified: existing.isVerified,
        }
      : payload.email.toLowerCase() === demoUser.email
        ? demoUser
        : null
    if (!user) {
      return HttpResponse.json(
        {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Email or password is incorrect.',
          },
        },
        { status: 401 },
      )
    }
    if (!user.isVerified) {
      return HttpResponse.json(
        {
          error: {
            code: 'EMAIL_NOT_VERIFIED',
            message: 'Verify your email address before signing in.',
          },
        },
        { status: 403 },
      )
    }
    authenticatedUser = {
      ...user,
      walletBalance: user.id === demoUser.id ? walletBalance : 0,
    }
    return HttpResponse.json(authenticatedUser)
  }),
  http.post('/api/auth/register', async ({ request }) => {
    await delay(200)
    const payload = (await request.json()) as { email: string; name: string }
    const user = {
      id: `user-${users.size + 1}`,
      email: payload.email,
      name: payload.name,
      isVerified: false,
    }
    users.set(payload.email.toLowerCase(), user)
    return HttpResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      verificationRequired: true,
    })
  }),
  http.post('/api/auth/verify-email', async ({ request }) => {
    await delay(200)
    const payload = (await request.json()) as { email: string; code: string }
    const user = users.get(payload.email.toLowerCase())
    if (!user || payload.code !== '123456') {
      return HttpResponse.json(
        {
          error: {
            code: 'INVALID_VERIFICATION_CODE',
            message: 'That verification code is incorrect or expired.',
          },
        },
        { status: 400 },
      )
    }
    user.isVerified = true
    authenticatedUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      walletBalance: 0,
      isVerified: true,
    }
    return HttpResponse.json(authenticatedUser)
  }),
  http.post('/api/auth/resend-verification', async () => {
    await delay(150)
    return HttpResponse.json({ success: true })
  }),
  http.post('/api/auth/logout', () => {
    authenticatedUser = null
    return HttpResponse.json({ success: true })
  }),
  http.post('/api/auth/forgot-password', async () => {
    await delay(200)
    return HttpResponse.json({ success: true })
  }),
  http.post('/api/auth/reset-password', async () => {
    await delay(200)
    return HttpResponse.json({ success: true })
  }),
  http.get('/api/me', () =>
    authenticatedUser
      ? HttpResponse.json({ ...authenticatedUser, walletBalance })
      : HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
          { status: 401 },
        ),
  ),
  http.get('/api/redemptions', ({ request }) => {
    if (!authenticatedUser?.isVerified) {
      return HttpResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Sign in with a verified account to continue.',
          },
        },
        { status: 401 },
      )
    }
    const url = new URL(request.url)
    const page = Number(url.searchParams.get('page') ?? 1)
    const limit = Number(url.searchParams.get('limit') ?? 10)
    const status = url.searchParams.get('status')
    const filtered = status ? history.filter((item) => item.status === status) : history
    const start = (page - 1) * limit
    return HttpResponse.json({
      items: filtered.slice(start, start + limit),
      page,
      limit,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
    })
  }),
]
