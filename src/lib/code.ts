export const CODE_LENGTH = 16

export function normalizeGiftCardCode(value: string): string {
  const chars = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH)
  return chars.match(/.{1,4}/g)?.join('-') ?? ''
}

export function isGiftCardCodeValid(value: string): boolean {
  return /^[A-Z0-9]{4}(?:-[A-Z0-9]{4}){3}$/.test(normalizeGiftCardCode(value))
}

export function maskGiftCardCode(value: string): string {
  const normalized = normalizeGiftCardCode(value)
  if (!isGiftCardCodeValid(normalized)) return normalized
  return `••••-••••-••••-${normalized.slice(-4)}`
}

export function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value)
}
