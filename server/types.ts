export interface ServerConfig {
  port: number
  frontendUrl: string
  nodeEnv: string
  databasePath: string
  sessionSecret: string
  giftCardPepper: string
  passwordResetUrl: string
  sessionTtlDays: number
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  smtpPassword: string
  smtpFrom: string
  trustProxyHops: number
}

export interface Account {
  id: string
  email: string
  name: string
  walletBalance: number
  isVerified: boolean
}

export interface Mailer {
  sendVerificationCode(email: string, code: string): Promise<void>
  sendPasswordReset(email: string, url: string): Promise<void>
  sendRedemptionReceipt(input: {
    email: string
    amount: number
    currency: string
    redemptionId: string
    destination: string
  }): Promise<void>
}
