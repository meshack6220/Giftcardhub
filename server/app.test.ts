import { afterEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp, dispatchOutboxOnce } from './app.js'
import { loadConfig } from './config.js'
import { openDatabase } from './database.js'
import { hashSecret } from './crypto.js'
import type { Mailer } from './types.js'

function setup() {
  const config = loadConfig({
    NODE_ENV: 'test',
    DATABASE_PATH: ':memory:',
    FRONTEND_URL: 'http://localhost:5173',
    SESSION_SECRET: 'test-session-secret',
    GIFT_CARD_PEPPER: 'test-gift-card-pepper',
  })
  const db = openDatabase(config)
  const codes: string[] = []
  const receipts: string[] = []
  const resetLinks: string[] = []
  const mailer: Mailer = {
    sendVerificationCode: async (_email, code) => {
      codes.push(code)
    },
    sendPasswordReset: async (_email, url) => {
      resetLinks.push(url)
    },
    sendRedemptionReceipt: async ({ redemptionId }) => {
      receipts.push(redemptionId)
    },
  }
  const app = createApp({ db, config, mailer })
  return { app, db, config, codes, receipts, resetLinks, mailer }
}

async function registerAndVerify(
  app: ReturnType<typeof createApp>,
  email = 'casey@example.com',
) {
  const agent = request.agent(app)
  const registration = await agent.post('/api/auth/register').send({
    name: 'Casey Example',
    email,
    password: 'secure-password-123',
  })
  expect(registration.status).toBe(201)
  return agent
}

describe('Giftly API', () => {
  const databases: Array<ReturnType<typeof openDatabase>> = []

  afterEach(() => {
    for (const db of databases.splice(0)) db.close()
    vi.restoreAllMocks()
  })

  it('requires a valid email verification code before issuing a session', async () => {
    const context = setup()
    databases.push(context.db)
    const agent = await registerAndVerify(context.app)

    expect((await agent.get('/api/me')).status).toBe(401)
    expect(
      (
        await agent.post('/api/auth/verify-email').send({
          email: 'casey@example.com',
          code: '000000',
        })
      ).status,
    ).toBe(400)

    const verified = await agent.post('/api/auth/verify-email').send({
      email: 'casey@example.com',
      code: context.codes[0],
    })
    expect(verified.status).toBe(200)
    expect(verified.body.isVerified).toBe(true)
    expect(verified.headers['set-cookie'][0]).toContain('HttpOnly')
    expect((await agent.get('/api/me')).body.email).toBe('casey@example.com')
  })

  it('matches gift card codes to the selected brand and accepts varied code lengths', async () => {
    const context = setup()
    databases.push(context.db)
    const agent = await registerAndVerify(context.app)
    await agent.post('/api/auth/verify-email').send({
      email: 'casey@example.com',
      code: context.codes[0],
    })
    context.db
      .prepare(
        `INSERT INTO gift_cards
         (code_hash, initial_value, remaining_value, currency, expires_at, brand_id)
         VALUES (?, 20, 20, 'USD', '2027-12-31', 'steam')`,
      )
      .run(hashSecret('STEAM123', context.config.giftCardPepper))

    const wrongBrand = await agent
      .post('/api/giftcards/validate')
      .send({ code: 'STEAM123', brandId: 'amazon' })
    const correctBrand = await agent
      .post('/api/giftcards/validate')
      .send({ code: 'STEAM123', brandId: 'steam' })

    expect(wrongBrand.body.status).toBe('invalid')
    expect(correctBrand.body).toMatchObject({
      status: 'valid',
      value: 20,
      brandId: 'steam',
    })
  })

  it('allows a verification resend after SMTP delivery fails and logs only safe details', async () => {
    const context = setup()
    databases.push(context.db)
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    context.mailer.sendVerificationCode = async () => {
      throw Object.assign(new Error('sensitive provider response'), {
        code: 'EAUTH',
        responseCode: 535,
      })
    }

    const registration = await request(context.app).post('/api/auth/register').send({
      name: 'Casey Example',
      email: 'casey@example.com',
      password: 'secure-password-123',
    })

    expect(registration.status).toBe(503)
    expect(registration.body.error.code).toBe('EMAIL_DELIVERY_FAILED')
    expect(errorLog).toHaveBeenCalledWith('[mail] verification delivery failed', {
      code: 'EAUTH',
      responseCode: 535,
    })
    expect(errorLog.mock.calls[0]).not.toContain('sensitive provider response')

    const resend = await request(context.app)
      .post('/api/auth/resend-verification')
      .send({ email: 'casey@example.com' })
    const queued = context.db
      .prepare('SELECT COUNT(*) AS count FROM email_outbox')
      .get() as { count: number }

    expect(resend.status).toBe(200)
    expect(queued.count).toBe(1)
  })

  it('redeems once per idempotency key and queues a receipt email', async () => {
    const context = setup()
    databases.push(context.db)
    const agent = await registerAndVerify(context.app, 'jordan@example.com')
    await agent.post('/api/auth/verify-email').send({
      email: 'jordan@example.com',
      code: context.codes[0],
    })

    const first = await agent
      .post('/api/giftcards/redeem')
      .set('Idempotency-Key', 'test-redemption-once')
      .send({
        code: 'GIFT-2025-ABCD-1234',
        brandId: 'steam',
        destination: { type: 'wallet' },
      })
    expect(first.status).toBe(200)
    expect(first.body.amount).toBe(50)

    const replay = await agent
      .post('/api/giftcards/redeem')
      .set('Idempotency-Key', 'test-redemption-once')
      .send({
        code: 'GIFT-2025-ABCD-1234',
        brandId: 'steam',
        destination: { type: 'wallet' },
      })
    expect(replay.body).toEqual(first.body)
    expect((await agent.get('/api/redemptions')).body.total).toBe(1)

    await dispatchOutboxOnce(context.db, context.mailer)
    expect(context.receipts).toEqual([first.body.redemptionId])
  })

  it('returns a conflict if an idempotency key is reused for different inputs', async () => {
    const context = setup()
    databases.push(context.db)
    const agent = await registerAndVerify(context.app, 'riley@example.com')
    await agent.post('/api/auth/verify-email').send({
      email: 'riley@example.com',
      code: context.codes[0],
    })

    await agent
      .post('/api/giftcards/redeem')
      .set('Idempotency-Key', 'reused-key')
      .send({
        code: 'GIFT-2025-ABCD-1234',
        brandId: 'steam',
        destination: { type: 'wallet' },
      })
    const conflict = await agent
      .post('/api/giftcards/redeem')
      .set('Idempotency-Key', 'reused-key')
      .send({
        code: 'GIFT-2025-ABCD-1234',
        brandId: 'steam',
        destination: { type: 'email', email: 'recipient@example.com' },
      })

    expect(conflict.status).toBe(409)
    expect(conflict.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED')
  })

  it('resets the password with a single-use token and revokes existing sessions', async () => {
    const context = setup()
    databases.push(context.db)
    const agent = await registerAndVerify(context.app, 'sam@example.com')
    await agent.post('/api/auth/verify-email').send({
      email: 'sam@example.com',
      code: context.codes[0],
    })
    await agent.post('/api/auth/forgot-password').send({ email: 'sam@example.com' })
    await dispatchOutboxOnce(context.db, context.mailer)
    const token = new URL(context.resetLinks[0]).searchParams.get('token')
    expect(token).toBeTruthy()

    const reset = await agent.post('/api/auth/reset-password').send({
      token,
      newPassword: 'new-secure-password-321',
    })
    expect(reset.status).toBe(200)
    expect((await agent.get('/api/me')).status).toBe(401)
    expect(
      (
        await agent.post('/api/auth/login').send({
          email: 'sam@example.com',
          password: 'secure-password-123',
        })
      ).status,
    ).toBe(401)
    expect(
      (
        await agent.post('/api/auth/login').send({
          email: 'sam@example.com',
          password: 'new-secure-password-321',
        })
      ).status,
    ).toBe(200)
  })
})
