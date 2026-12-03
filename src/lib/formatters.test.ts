import { describe, expect, it } from 'vitest'
import { isGiftCardCodeValid, maskGiftCardCode, normalizeGiftCardCode } from './code'
import { codeSchema, emailSchema } from './validation'

describe('gift card code utilities', () => {
  it('formats pasted text as uppercase groups and preserves long input for validation', () => {
    expect(normalizeGiftCardCode('gift 2025 abcd 1234 extra')).toBe(
      'GIFT-2025-ABCD-1234-EXTR-A',
    )
    expect(normalizeGiftCardCode('a'.repeat(40))).toBe(
      'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA',
    )
  })

  it('accepts card codes between 8 and 32 characters', () => {
    expect(isGiftCardCodeValid('GIFT-2025-ABCD-1234')).toBe(true)
    expect(isGiftCardCodeValid('STEAM123')).toBe(true)
    expect(isGiftCardCodeValid('A'.repeat(33))).toBe(false)
    expect(isGiftCardCodeValid('SHORT7')).toBe(false)
  })

  it('masks every group except the last four characters', () => {
    expect(maskGiftCardCode('GIFT-2025-ABCD-1234')).toBe('••••-••••-••••-1234')
  })
})

describe('form validators', () => {
  it('rejects invalid codes and accepts varied card code lengths', () => {
    expect(codeSchema.safeParse('bad').success).toBe(false)
    expect(codeSchema.safeParse('GIFT-2025-ABCD-1234').success).toBe(true)
    expect(codeSchema.safeParse('STEAM123').success).toBe(true)
  })

  it('validates email addresses', () => {
    expect(emailSchema.safeParse('hello@example.com').success).toBe(true)
    expect(emailSchema.safeParse('not-an-email').success).toBe(false)
  })
})
