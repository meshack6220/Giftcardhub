import { randomUUID } from 'node:crypto'
import cors from 'cors'
import express, { type ErrorRequestHandler, type Request, type Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import type { Account, Mailer, ServerConfig } from './types.js'
import type { Database } from './database.js'
import {
  constantTimeEqual,
  createOpaqueToken,
  createVerificationCode,
  hashPassword,
  hashSecret,
  sha256,
  verifyPassword,
} from './crypto.js'
import { GIFT_CARD_BRAND_IDS, type GiftCardBrandId } from './giftCardBrands.js'

const emailSchema = z.string().trim().email().max(254)
const brandIdSchema = z.enum(GIFT_CARD_BRAND_IDS)
const passwordSchema = z.string().min(8).max(128)
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  password: passwordSchema,
})
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) })
const codeRequestSchema = z.object({
  code: z.string().trim().min(1).max(64),
  brandId: brandIdSchema,
})
const verifyEmailSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/),
})
const resetPasswordSchema = z.object({
  token: z.string().min(32).max(128),
  newPassword: passwordSchema,
})
const redemptionSchema = z.object({
  code: z.string().trim().min(1).max(64),
  brandId: brandIdSchema,
  destination: z.discriminatedUnion('type', [
    z.object({ type: z.literal('wallet') }),
    z.object({ type: z.literal('email'), email: emailSchema }),
  ]),
})
const outboxPayloadSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('redemption_receipt'),
    amount: z.number(),
    currency: z.string(),
    redemptionId: z.string(),
    destination: z.string(),
  }),
  z.object({ kind: z.literal('password_reset'), url: z.string().url() }),
  z.object({ kind: z.literal('verification_code'), code: z.string().regex(/^\d{6}$/) }),
])

const SESSION_COOKIE = 'giftly_session'
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000
const VERIFICATION_TTL_MS = 10 * 60 * 1000
const RESET_TTL_MS = 30 * 60 * 1000

interface UserRow {
  id: string
  email: string
  name: string
  wallet_balance: number
  is_verified: number
}

interface GiftCardRow {
  initial_value: number
  remaining_value: number
  currency: string
  expires_at: string
  brand_id: GiftCardBrandId
}

interface RedemptionResponse {
  redemptionId: string
  brandId: GiftCardBrandId
  amount: number
  currency: string
  newBalance: number
  redeemedAt: string
}

interface OutboxPayload {
  amount: number
  currency: string
  redemptionId: string
  destination: string
}

type OutboxKind = 'redemption_receipt' | 'password_reset' | 'verification_code'

interface SmtpFailure extends Error {
  code?: string
  responseCode?: number
}

function logMailFailure(operation: string, error: unknown): void {
  if (!(error instanceof Error)) {
    console.error(`[mail] ${operation} failed`, { code: 'UNKNOWN' })
    return
  }
  const failure = error as SmtpFailure
  console.error(`[mail] ${operation} failed`, {
    ...(typeof failure.code === 'string' && /^[A-Z0-9_-]{1,32}$/.test(failure.code)
      ? { code: failure.code }
      : {}),
    ...(typeof failure.responseCode === 'number'
      ? { responseCode: failure.responseCode }
      : {}),
  })
}

export interface AppDependencies {
  db: Database
  config: ServerConfig
  mailer: Mailer
}

function respondError(
  response: Response,
  status: number,
  code: string,
  message: string,
  retryAfter?: number,
): void {
  response.status(status).json({
    error: { code, message, ...(retryAfter === undefined ? {} : { retryAfter }) },
  })
}

function getCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const [key, ...valueParts] = part.trim().split('=')
    if (key === name) return decodeURIComponent(valueParts.join('='))
  }
  return undefined
}

function publicAccount(row: UserRow): Account {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    walletBalance: row.wallet_balance,
    isVerified: row.is_verified === 1,
  }
}

function normalizeCardCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function setSessionCookie(response: Response, token: string, production: boolean): void {
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: production,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

function createSession(
  db: Database,
  userId: string,
  config: ServerConfig,
  response: Response,
): void {
  const token = createOpaqueToken()
  const expiresAt = new Date(
    Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000,
  ).toISOString()
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  ).run(hashSecret(token, config.sessionSecret), userId, expiresAt)
  setSessionCookie(response, token, config.nodeEnv === 'production')
}

function authMiddleware(db: Database, config: ServerConfig): express.RequestHandler {
  return (request, response, next) => {
    const token = getCookie(request, SESSION_COOKIE)
    if (!token) {
      respondError(
        response,
        401,
        'UNAUTHENTICATED',
        'Sign in with a verified account to continue.',
      )
      return
    }

    const row = db
      .prepare(
        `SELECT u.id, u.email, u.name, u.wallet_balance, u.is_verified
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(hashSecret(token, config.sessionSecret), new Date().toISOString()) as
      UserRow | undefined

    if (!row || row.is_verified !== 1) {
      respondError(
        response,
        401,
        'UNAUTHENTICATED',
        'Sign in with a verified account to continue.',
      )
      return
    }
    request.user = publicAccount(row)
    next()
  }
}

function requireSameOrigin(frontendUrl: string): express.RequestHandler {
  return (request, response, next) => {
    const origin = request.get('origin')
    if (origin && origin !== frontendUrl) {
      respondError(
        response,
        403,
        'ORIGIN_NOT_ALLOWED',
        'This request origin is not allowed.',
      )
      return
    }
    next()
  }
}

function createLimiter(limit: number, windowMs: number) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_request, response) => {
      respondError(
        response,
        429,
        'RATE_LIMITED',
        'Too many attempts. Please wait before trying again.',
        60,
      )
    },
  })
}

function lookupGiftCard(
  db: Database,
  codeHash: string,
  brandId: GiftCardBrandId,
): {
  status: 'valid' | 'redeemed' | 'expired' | 'invalid'
  value: number
  currency: string
  expiresAt: string
  brandId: GiftCardBrandId
} {
  const card = db
    .prepare(
      'SELECT initial_value, remaining_value, currency, expires_at, brand_id FROM gift_cards WHERE code_hash = ? AND brand_id = ?',
    )
    .get(codeHash, brandId) as GiftCardRow | undefined

  if (!card) {
    return { status: 'invalid', value: 0, currency: 'USD', expiresAt: '', brandId }
  }
  if (card.remaining_value <= 0) {
    return {
      status: 'redeemed',
      value: card.remaining_value,
      currency: card.currency,
      expiresAt: card.expires_at,
      brandId: card.brand_id,
    }
  }
  if (card.expires_at < new Date().toISOString().slice(0, 10)) {
    return {
      status: 'expired',
      value: card.remaining_value,
      currency: card.currency,
      expiresAt: card.expires_at,
      brandId: card.brand_id,
    }
  }
  return {
    status: 'valid',
    value: card.remaining_value,
    currency: card.currency,
    expiresAt: card.expires_at,
    brandId: card.brand_id,
  }
}

export function createApp({ db, config, mailer }: AppDependencies): express.Express {
  const app = express()
  const authenticated = authMiddleware(db, config)
  const authLimiter = createLimiter(10, 15 * 60 * 1000)
  const registerLimiter = createLimiter(5, 60 * 60 * 1000)
  const giftCardLimiter = createLimiter(10, 15 * 60 * 1000)

  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxyHops)
  app.use(helmet())
  app.use(
    cors({
      origin: config.frontendUrl,
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Idempotency-Key'],
    }),
  )
  app.use(express.json({ limit: '16kb' }))
  app.use(requireSameOrigin(config.frontendUrl))

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.post('/api/auth/register', registerLimiter, async (request, response, next) => {
    const parsed = registerSchema.safeParse(request.body)
    if (!parsed.success) {
      respondError(
        response,
        400,
        'VALIDATION_ERROR',
        'Enter a valid name, email, and password.',
      )
      return
    }
    const { name, email, password } = parsed.data
    const id = randomUUID()
    const code = createVerificationCode()
    const now = new Date()
    try {
      db.prepare(
        `INSERT INTO users (id, email, name, password_hash, is_verified, created_at)
         VALUES (?, ?, ?, ?, 0, ?)`,
      ).run(id, email, name, await hashPassword(password), now.toISOString())
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        respondError(
          response,
          409,
          'EMAIL_ALREADY_REGISTERED',
          'An account already exists for that email.',
        )
        return
      }
      next(error)
      return
    }

    db.prepare(
      `INSERT INTO verification_codes (user_id, code_hash, expires_at, attempts, sent_at)
       VALUES (?, ?, ?, 0, ?)`,
    ).run(
      id,
      hashSecret(code, config.sessionSecret),
      new Date(now.getTime() + VERIFICATION_TTL_MS).toISOString(),
      now.toISOString(),
    )

    try {
      await mailer.sendVerificationCode(email, code)
    } catch (error) {
      db.prepare('UPDATE verification_codes SET sent_at = ? WHERE user_id = ?').run(
        new Date(Date.now() - 60_000).toISOString(),
        id,
      )
      logMailFailure('verification delivery', error)
      respondError(
        response,
        503,
        'EMAIL_DELIVERY_FAILED',
        'We could not send your verification email. Try resending the code.',
      )
      return
    }

    response.status(201).json({ id, email, name, verificationRequired: true })
  })

  app.post('/api/auth/verify-email', authLimiter, async (request, response, next) => {
    const parsed = verifyEmailSchema.safeParse(request.body)
    if (!parsed.success) {
      respondError(
        response,
        400,
        'INVALID_VERIFICATION_CODE',
        'Enter a valid email and 6-digit code.',
      )
      return
    }
    const email = parsed.data.email.toLowerCase()
    const user = db
      .prepare(
        'SELECT id, email, name, wallet_balance, is_verified FROM users WHERE email = ?',
      )
      .get(email) as UserRow | undefined
    if (!user || user.is_verified === 1) {
      respondError(
        response,
        400,
        'INVALID_VERIFICATION_CODE',
        'That verification code is incorrect or expired.',
      )
      return
    }
    const verification = db
      .prepare(
        'SELECT code_hash, expires_at, attempts FROM verification_codes WHERE user_id = ?',
      )
      .get(user.id) as
      { code_hash: string; expires_at: string; attempts: number } | undefined
    if (!verification || verification.expires_at <= new Date().toISOString()) {
      respondError(
        response,
        400,
        'INVALID_VERIFICATION_CODE',
        'That verification code is incorrect or expired.',
      )
      return
    }
    if (verification.attempts >= 5) {
      respondError(
        response,
        429,
        'RATE_LIMITED',
        'Too many verification attempts. Request a new code.',
        600,
      )
      return
    }
    const suppliedHash = hashSecret(parsed.data.code, config.sessionSecret)
    if (!constantTimeEqual(verification.code_hash, suppliedHash)) {
      db.prepare(
        'UPDATE verification_codes SET attempts = attempts + 1 WHERE user_id = ?',
      ).run(user.id)
      respondError(
        response,
        400,
        'INVALID_VERIFICATION_CODE',
        'That verification code is incorrect or expired.',
      )
      return
    }

    const activate = db.transaction(() => {
      db.prepare('UPDATE users SET is_verified = 1 WHERE id = ?').run(user.id)
      db.prepare('DELETE FROM verification_codes WHERE user_id = ?').run(user.id)
      createSession(db, user.id, config, response)
    })
    try {
      activate()
      response.json({ ...publicAccount(user), isVerified: true })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/auth/resend-verification', authLimiter, async (request, response) => {
    const parsed = z.object({ email: emailSchema }).safeParse(request.body)
    if (!parsed.success) {
      respondError(response, 400, 'VALIDATION_ERROR', 'Enter a valid email address.')
      return
    }
    const user = db
      .prepare('SELECT id, is_verified FROM users WHERE email = ?')
      .get(parsed.data.email.toLowerCase()) as
      { id: string; is_verified: number } | undefined
    if (!user || user.is_verified === 1) {
      response.json({ success: true })
      return
    }
    const existing = db
      .prepare('SELECT sent_at FROM verification_codes WHERE user_id = ?')
      .get(user.id) as { sent_at: string } | undefined
    const sentAt = existing?.sent_at ? Date.parse(existing.sent_at) : 0
    if (Date.now() - sentAt < 60_000) {
      response.json({ success: true })
      return
    }

    const code = createVerificationCode()
    const now = new Date()
    db.prepare(
      `INSERT INTO verification_codes (user_id, code_hash, expires_at, attempts, sent_at)
       VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         code_hash = excluded.code_hash,
         expires_at = excluded.expires_at,
         attempts = 0,
         sent_at = excluded.sent_at`,
    ).run(
      user.id,
      hashSecret(code, config.sessionSecret),
      new Date(now.getTime() + VERIFICATION_TTL_MS).toISOString(),
      now.toISOString(),
    )
    db.prepare(
      `INSERT INTO email_outbox (id, recipient, kind, payload_json, next_attempt_at)
       VALUES (?, ?, 'verification_code', ?, ?)`,
    ).run(randomUUID(), parsed.data.email, JSON.stringify({ code }), now.toISOString())
    response.json({ success: true })
  })

  app.post('/api/auth/login', authLimiter, async (request, response, next) => {
    const parsed = loginSchema.safeParse(request.body)
    if (!parsed.success) {
      respondError(response, 400, 'VALIDATION_ERROR', 'Enter a valid email and password.')
      return
    }
    const user = db
      .prepare(
        'SELECT id, email, name, password_hash, wallet_balance, is_verified FROM users WHERE email = ?',
      )
      .get(parsed.data.email.toLowerCase()) as
      (UserRow & { password_hash: string }) | undefined
    if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
      respondError(
        response,
        401,
        'INVALID_CREDENTIALS',
        'Email or password is incorrect.',
      )
      return
    }
    if (user.is_verified !== 1) {
      respondError(
        response,
        403,
        'EMAIL_NOT_VERIFIED',
        'Verify your email address before signing in.',
      )
      return
    }
    try {
      createSession(db, user.id, config, response)
      response.json(publicAccount(user))
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/auth/logout', (request, response) => {
    const token = getCookie(request, SESSION_COOKIE)
    if (token) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(
        hashSecret(token, config.sessionSecret),
      )
    }
    response.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: config.nodeEnv === 'production',
      sameSite: 'lax',
      path: '/',
    })
    response.json({ success: true })
  })

  app.post('/api/auth/forgot-password', authLimiter, async (request, response) => {
    const parsed = z.object({ email: emailSchema }).safeParse(request.body)
    if (!parsed.success) {
      respondError(response, 400, 'VALIDATION_ERROR', 'Enter a valid email address.')
      return
    }
    const user = db
      .prepare('SELECT id, email FROM users WHERE email = ? AND is_verified = 1')
      .get(parsed.data.email.toLowerCase()) as { id: string; email: string } | undefined
    if (user) {
      const token = createOpaqueToken()
      const resetUrl = new URL(config.passwordResetUrl)
      resetUrl.searchParams.set('token', token)
      db.prepare(
        `INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at`,
      ).run(
        user.id,
        hashSecret(token, config.sessionSecret),
        new Date(Date.now() + RESET_TTL_MS).toISOString(),
      )
      db.prepare(
        `INSERT INTO email_outbox (id, recipient, kind, payload_json, next_attempt_at)
         VALUES (?, ?, 'password_reset', ?, ?)`,
      ).run(
        randomUUID(),
        user.email,
        JSON.stringify({ url: resetUrl.toString() }),
        new Date().toISOString(),
      )
    }
    response.json({ success: true })
  })

  app.post('/api/auth/reset-password', authLimiter, async (request, response, next) => {
    const parsed = resetPasswordSchema.safeParse(request.body)
    if (!parsed.success) {
      respondError(
        response,
        400,
        'VALIDATION_ERROR',
        'Enter a valid reset token and new password.',
      )
      return
    }
    const reset = db
      .prepare(
        'SELECT user_id, token_hash, expires_at FROM password_resets WHERE token_hash = ?',
      )
      .get(hashSecret(parsed.data.token, config.sessionSecret)) as
      { user_id: string; token_hash: string; expires_at: string } | undefined
    if (!reset || reset.expires_at <= new Date().toISOString()) {
      respondError(
        response,
        400,
        'INVALID_RESET_TOKEN',
        'That password reset link is invalid or expired.',
      )
      return
    }
    try {
      const passwordHash = await hashPassword(parsed.data.newPassword)
      const resetPassword = db.transaction(() => {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
          passwordHash,
          reset.user_id,
        )
        db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(reset.user_id)
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(reset.user_id)
      })
      resetPassword()
      response.json({ success: true })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/me', authenticated, (request, response) => {
    response.json(request.user)
  })

  app.get('/api/redemptions', authenticated, (request, response) => {
    const querySchema = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
      status: z.enum(['completed', 'pending', 'failed']).optional(),
    })
    const parsed = querySchema.safeParse(request.query)
    if (!parsed.success) {
      respondError(
        response,
        400,
        'VALIDATION_ERROR',
        'Invalid page, limit, or status filter.',
      )
      return
    }
    const { page, limit, status } = parsed.data
    const userId = request.user?.id
    if (!userId) {
      respondError(
        response,
        401,
        'UNAUTHENTICATED',
        'Sign in with a verified account to continue.',
      )
      return
    }
    const whereStatus = status ? 'AND status = ?' : ''
    const args = status ? [userId, status] : [userId]
    const total = (
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM redemptions WHERE user_id = ? ${whereStatus}`,
        )
        .get(...args) as {
        count: number
      }
    ).count
    const items = db
      .prepare(
        `SELECT r.id, r.amount, r.currency, r.status, r.redeemed_at,
                r.destination_type, r.destination_email, g.brand_id
         FROM redemptions r
         JOIN gift_cards g ON g.code_hash = r.code_hash
         WHERE r.user_id = ? ${whereStatus}
         ORDER BY r.redeemed_at DESC LIMIT ? OFFSET ?`,
      )
      .all(...args, limit, (page - 1) * limit) as Array<{
      id: string
      amount: number
      currency: string
      status: string
      redeemed_at: string
      destination_type: string
      destination_email: string | null
      brand_id: GiftCardBrandId
    }>
    response.json({
      items: items.map((item) => ({
        id: item.id,
        brandId: item.brand_id,
        amount: item.amount,
        currency: item.currency,
        status: item.status,
        redeemedAt: item.redeemed_at,
        destination:
          item.destination_type === 'wallet' ? 'Wallet' : item.destination_email,
      })),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    })
  })

  app.post(
    '/api/giftcards/validate',
    authenticated,
    giftCardLimiter,
    (request, response) => {
      const parsed = codeRequestSchema.safeParse(request.body)
      if (!parsed.success) {
        respondError(response, 400, 'VALIDATION_ERROR', 'Enter a valid gift card code.')
        return
      }
      const code = normalizeCardCode(parsed.data.code)
      if (!/^[A-Z0-9]{8,32}$/.test(code)) {
        response.json({
          status: 'invalid',
          value: 0,
          currency: 'USD',
          expiresAt: '',
          brandId: parsed.data.brandId,
        })
        return
      }
      const codeHash = hashSecret(code, config.giftCardPepper)
      response.json(lookupGiftCard(db, codeHash, parsed.data.brandId))
    },
  )

  app.post(
    '/api/giftcards/balance',
    authenticated,
    giftCardLimiter,
    (request, response) => {
      const parsed = codeRequestSchema.safeParse(request.body)
      if (!parsed.success) {
        respondError(response, 400, 'VALIDATION_ERROR', 'Enter a valid gift card code.')
        return
      }
      const code = normalizeCardCode(parsed.data.code)
      if (!/^[A-Z0-9]{8,32}$/.test(code)) {
        response.json({
          status: 'invalid',
          value: 0,
          currency: 'USD',
          expiresAt: '',
          brandId: parsed.data.brandId,
        })
        return
      }
      response.json(
        lookupGiftCard(db, hashSecret(code, config.giftCardPepper), parsed.data.brandId),
      )
    },
  )

  app.post(
    '/api/giftcards/redeem',
    authenticated,
    giftCardLimiter,
    (request, response, next) => {
      const parsed = redemptionSchema.safeParse(request.body)
      if (!parsed.success) {
        respondError(
          response,
          400,
          'VALIDATION_ERROR',
          'Enter a valid code and delivery destination.',
        )
        return
      }
      const userId = request.user?.id
      const idempotencyKey = request.get('Idempotency-Key')
      if (!userId) {
        respondError(
          response,
          401,
          'UNAUTHENTICATED',
          'Sign in with a verified account to continue.',
        )
        return
      }
      if (!idempotencyKey || idempotencyKey.length > 128) {
        respondError(
          response,
          400,
          'IDEMPOTENCY_KEY_REQUIRED',
          'A valid Idempotency-Key header is required.',
        )
        return
      }
      const code = normalizeCardCode(parsed.data.code)
      if (!/^[A-Z0-9]{8,32}$/.test(code)) {
        respondError(response, 400, 'INVALID_CODE', 'This gift card code is invalid.')
        return
      }
      const codeHash = hashSecret(code, config.giftCardPepper)
      const destination = parsed.data.destination
      const payloadHash = sha256(
        JSON.stringify({
          codeHash,
          brandId: parsed.data.brandId,
          destination:
            destination.type === 'wallet'
              ? destination
              : { ...destination, email: destination.email.toLowerCase() },
        }),
      )

      try {
        const existing = db
          .prepare(
            'SELECT payload_hash, response_json FROM idempotency_records WHERE user_id = ? AND idempotency_key = ?',
          )
          .get(userId, idempotencyKey) as
          { payload_hash: string; response_json: string } | undefined
        if (existing) {
          if (existing.payload_hash !== payloadHash) {
            respondError(
              response,
              409,
              'IDEMPOTENCY_KEY_REUSED',
              'Use a new request key for different redemption details.',
            )
            return
          }
          response.json(JSON.parse(existing.response_json) as RedemptionResponse)
          return
        }

        const createRedemption = db.transaction(() => {
          const card = lookupGiftCard(db, codeHash, parsed.data.brandId)
          if (card.status !== 'valid') return { status: card.status } as const
          const user = db
            .prepare('SELECT wallet_balance, email FROM users WHERE id = ?')
            .get(userId) as { wallet_balance: number; email: string }
          const redemptionId = `RDM-${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`
          const redeemedAt = new Date().toISOString()
          const newBalance =
            destination.type === 'wallet'
              ? user.wallet_balance + card.value
              : user.wallet_balance

          db.prepare('UPDATE gift_cards SET remaining_value = 0 WHERE code_hash = ?').run(
            codeHash,
          )
          if (destination.type === 'wallet') {
            db.prepare('UPDATE users SET wallet_balance = ? WHERE id = ?').run(
              newBalance,
              userId,
            )
          }
          db.prepare(
            `INSERT INTO redemptions
           (id, user_id, code_hash, amount, currency, status, redeemed_at, destination_type, destination_email)
           VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?)`,
          ).run(
            redemptionId,
            userId,
            codeHash,
            card.value,
            card.currency,
            redeemedAt,
            destination.type,
            destination.type === 'email' ? destination.email : null,
          )

          const result: RedemptionResponse = {
            redemptionId,
            brandId: card.brandId,
            amount: card.value,
            currency: card.currency,
            newBalance,
            redeemedAt,
          }
          db.prepare(
            `INSERT INTO idempotency_records
           (user_id, idempotency_key, payload_hash, response_json, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          ).run(userId, idempotencyKey, payloadHash, JSON.stringify(result), redeemedAt)

          const receiptEmail =
            destination.type === 'email' ? destination.email : user.email
          const outboxPayload: OutboxPayload = {
            amount: card.value,
            currency: card.currency,
            redemptionId,
            destination:
              destination.type === 'wallet' ? 'Giftly wallet' : 'Email delivery',
          }
          db.prepare(
            `INSERT INTO email_outbox (id, recipient, payload_json, next_attempt_at)
           VALUES (?, ?, ?, ?)`,
          ).run(randomUUID(), receiptEmail, JSON.stringify(outboxPayload), redeemedAt)
          return { status: 'valid', result } as const
        })

        const outcome = createRedemption()
        if (outcome.status !== 'valid') {
          const errors = {
            invalid: [
              'INVALID_CODE',
              404,
              'We could not find a gift card with that code.',
            ],
            redeemed: [
              'ALREADY_REDEEMED',
              409,
              'This gift card has already been redeemed.',
            ],
            expired: ['EXPIRED', 409, 'This gift card has expired.'],
          } as const
          const [codeName, status, message] = errors[outcome.status]
          respondError(response, status, codeName, message)
          return
        }
        response.json(outcome.result)
      } catch (error) {
        next(error)
      }
    },
  )

  app.use((_request, response) => {
    respondError(response, 404, 'NOT_FOUND', 'The requested API route was not found.')
  })

  const errorHandler: ErrorRequestHandler = (_error, _request, response, _next) => {
    void _next
    console.error('[api] request failed')
    respondError(
      response,
      500,
      'SERVER_ERROR',
      'Something went wrong on our end. Please try again.',
    )
  }
  app.use(errorHandler)
  return app
}

export async function dispatchOutboxOnce(db: Database, mailer: Mailer): Promise<void> {
  const jobs = db
    .prepare(
      `SELECT id, recipient, payload_json, attempts, kind
       FROM email_outbox
       WHERE sent_at IS NULL AND next_attempt_at <= ? AND attempts < 8
       ORDER BY next_attempt_at LIMIT 20`,
    )
    .all(new Date().toISOString()) as Array<{
    id: string
    recipient: string
    payload_json: string
    attempts: number
    kind: OutboxKind
  }>

  for (const job of jobs) {
    try {
      const rawPayload: unknown = JSON.parse(job.payload_json)
      if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
        throw new Error('Invalid email outbox payload.')
      }
      const parsedPayload = outboxPayloadSchema.safeParse({
        ...rawPayload,
        kind: job.kind,
      })
      if (!parsedPayload.success) throw new Error('Invalid email outbox payload.')
      if (parsedPayload.data.kind === 'redemption_receipt') {
        await mailer.sendRedemptionReceipt({
          email: job.recipient,
          amount: parsedPayload.data.amount,
          currency: parsedPayload.data.currency,
          redemptionId: parsedPayload.data.redemptionId,
          destination: parsedPayload.data.destination,
        })
      } else if (parsedPayload.data.kind === 'password_reset') {
        await mailer.sendPasswordReset(job.recipient, parsedPayload.data.url)
      } else if (parsedPayload.data.kind === 'verification_code') {
        await mailer.sendVerificationCode(job.recipient, parsedPayload.data.code)
      } else {
        throw new Error('Invalid email outbox payload.')
      }
      db.prepare('UPDATE email_outbox SET sent_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        job.id,
      )
    } catch (error) {
      const attempts = job.attempts + 1
      const delaySeconds = Math.min(60 * 60, 2 ** attempts * 15)
      const nextAttempt = new Date(Date.now() + delaySeconds * 1000).toISOString()
      db.prepare(
        'UPDATE email_outbox SET attempts = ?, next_attempt_at = ? WHERE id = ?',
      ).run(attempts, nextAttempt, job.id)
      logMailFailure('outbox delivery; retry scheduled', error)
    }
  }
}
