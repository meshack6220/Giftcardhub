export const GIFT_CARD_BRAND_IDS = [
  'amazon',
  'steam',
  'google-play',
  'razer-gold',
  'apple',
  'playstation',
  'xbox',
  'roblox',
  'netflix',
  'spotify',
  'nintendo-eshop',
  'walmart',
  'other',
] as const

export type GiftCardBrandId = (typeof GIFT_CARD_BRAND_IDS)[number]
