import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto'

export function hashSecret(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('hex')
}

export function hashPassword(value: string): Promise<string> {
  return import('bcryptjs').then(({ hash }) => hash(value, 12))
}

export function verifyPassword(value: string, hashed: string): Promise<boolean> {
  return import('bcryptjs').then(({ compare }) => compare(value, hashed))
}

export function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url')
}

export function createVerificationCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0')
}

export function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, 'hex')
  const rightBuffer = Buffer.from(right, 'hex')
  return (
    leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
  )
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
