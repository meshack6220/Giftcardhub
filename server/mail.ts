import nodemailer, { type Transporter } from 'nodemailer'
import type { Mailer, ServerConfig } from './types.js'

export function createMailer(config: ServerConfig): Mailer {
  let transport: Transporter | null = null
  if (config.smtpHost) {
    transport = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth: config.smtpUser
        ? { user: config.smtpUser, pass: config.smtpPassword }
        : undefined,
    })
  }

  async function send(
    to: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    if (!transport) {
      if (config.nodeEnv === 'production')
        throw new Error('Email transport is not configured.')
      console.info(`[mail-preview] ${subject} queued for ${to}\n${text}`)
      return
    }
    await transport.sendMail({ from: config.smtpFrom, to, subject, text, html })
  }

  return {
    sendVerificationCode: (email, code) =>
      send(
        email,
        'Verify your Giftly account',
        `Your Giftly verification code is ${code}. It expires in 10 minutes.`,
        `<p>Your Giftly verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
      ),
    sendPasswordReset: (email, url) =>
      send(
        email,
        'Reset your Giftly password',
        `Use this link to reset your password: ${url}`,
        `<p><a href="${escapeHtml(url)}">Reset your Giftly password</a></p><p>This link expires in 30 minutes.</p>`,
      ),
    sendRedemptionReceipt: (input) => {
      const amount = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: input.currency,
      }).format(input.amount)
      const safeReceipt = escapeHtml(input.redemptionId)
      const safeDestination = escapeHtml(input.destination)
      return send(
        input.email,
        'Your Giftly redemption receipt',
        `Your ${amount} gift card redemption is complete. Receipt: ${input.redemptionId}. Destination: ${input.destination}.`,
        `<p>Your <strong>${escapeHtml(amount)}</strong> gift card redemption is complete.</p><p>Receipt: ${safeReceipt}<br>Destination: ${safeDestination}</p>`,
      )
    },
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[char] ?? char
  })
}
