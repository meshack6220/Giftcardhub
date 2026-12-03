export const MIN_CODE_LENGTH = 8
export const MAX_CODE_LENGTH = 32
const MAX_INPUT_LENGTH = 64

export function normalizeGiftCardCode(value: string): string {
  const chars = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, MAX_INPUT_LENGTH)
  return chars.match(/.{1,4}/g)?.join('-') ?? ''
}

export function isGiftCardCodeValid(value: string): boolean {
  const length = value.toUpperCase().replace(/[^A-Z0-9]/g, '').length
  return length >= MIN_CODE_LENGTH && length <= MAX_CODE_LENGTH
}

export function maskGiftCardCode(value: string): string {
  const normalized = normalizeGiftCardCode(value)
  if (!isGiftCardCodeValid(normalized)) return normalized
  const characters = normalized.replace(/-/g, '')
  return (
    `${'•'.repeat(characters.length - 4)}${characters.slice(-4)}`
      .match(/.{1,4}/g)
      ?.join('-') ?? ''
  )
}

export function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value)
}
