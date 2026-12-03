import { describe, expect, it } from 'vitest'
import { isGiftCardCodeValid, maskGiftCardCode, normalizeGiftCardCode } from './code'
import { codeSchema, emailSchema } from './validation'

describe('gift card code utilities', () => {
  it('formats pasted text as uppercase groups and caps it at 16 characters', () => {
    expect(normalizeGiftCardCode('gift 2025 abcd 1234 extra')).toBe('GIFT-2025-ABCD-1234')
  })

  it('validates only four groups of four alphanumeric characters', () => {
    expect(isGiftCardCodeValid('GIFT-2025-ABCD-1234')).toBe(true)
    expect(isGiftCardCodeValid('GIFT-2025-ABCD-12')).toBe(false)
  })

  it('masks every group except the last four characters', () => {
    expect(maskGiftCardCode('GIFT-2025-ABCD-1234')).toBe('••••-••••-••••-1234')
  })
})

describe('form validators', () => {
  it('rejects invalid codes and accepts valid formatted codes', () => {
    expect(codeSchema.safeParse('bad').success).toBe(false)
    expect(codeSchema.safeParse('GIFT-2025-ABCD-1234').success).toBe(true)
  })

  it('validates email addresses', () => {
    expect(emailSchema.safeParse('hello@example.com').success).toBe(true)
    expect(emailSchema.safeParse('not-an-email').success).toBe(false)
  })
})
