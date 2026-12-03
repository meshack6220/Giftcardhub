import 'dotenv/config'
import type { ServerConfig } from './types.js'

function requiredSecret(
  name: string,
  value: string | undefined,
  production: boolean,
): string {
  if (production && (!value || value.length < 32 || value.startsWith('replace-with-'))) {
    throw new Error(
      `${name} must be a unique secret of at least 32 characters in production.`,
    )
  }
  return value || `local-development-${name.toLowerCase()}-only`
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const nodeEnv = env.NODE_ENV || 'development'
  const production = nodeEnv === 'production'
  const smtpHost = env.SMTP_HOST || ''
  if (production && !smtpHost) {
    throw new Error('SMTP_HOST is required in production to deliver verification emails.')
  }
  const frontendUrl = (env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')
  const passwordResetUrl =
    env.PASSWORD_RESET_URL || 'http://localhost:5173/reset-password'
  const trustProxyHops = Number(env.TRUST_PROXY_HOPS || 0)
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.')
  }
  if (
    production &&
    (!frontendUrl.startsWith('https://') || !passwordResetUrl.startsWith('https://'))
  ) {
    throw new Error('FRONTEND_URL and PASSWORD_RESET_URL must use HTTPS in production.')
  }

  return {
    port: Number(env.PORT || 8080),
    frontendUrl,
    nodeEnv,
    databasePath: env.DATABASE_PATH || './server/data/giftly.sqlite',
    sessionSecret: requiredSecret('SESSION_SECRET', env.SESSION_SECRET, production),
    giftCardPepper: requiredSecret('GIFT_CARD_PEPPER', env.GIFT_CARD_PEPPER, production),
    passwordResetUrl,
    sessionTtlDays: 7,
    smtpHost,
    smtpPort: Number(env.SMTP_PORT || 587),
    smtpSecure: env.SMTP_SECURE === 'true',
    smtpUser: env.SMTP_USER || '',
    smtpPassword: env.SMTP_PASSWORD || '',
    smtpFrom: env.SMTP_FROM || 'Giftly <no-reply@example.com>',
    trustProxyHops,
  }
}
