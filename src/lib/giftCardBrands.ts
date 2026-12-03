import type { GiftCardBrand } from '../api/types'

export const GIFT_CARD_BRANDS: GiftCardBrand[] = [
  { id: 'amazon', name: 'Amazon', category: 'Shopping' },
  { id: 'steam', name: 'Steam Wallet', category: 'Gaming' },
  { id: 'google-play', name: 'Google Play', category: 'Apps & games' },
  { id: 'razer-gold', name: 'Razer Gold', category: 'Gaming' },
  { id: 'apple', name: 'Apple Gift Card', category: 'Digital' },
  { id: 'playstation', name: 'PlayStation Store', category: 'Gaming' },
  { id: 'xbox', name: 'Xbox', category: 'Gaming' },
  { id: 'roblox', name: 'Roblox', category: 'Gaming' },
  { id: 'netflix', name: 'Netflix', category: 'Entertainment' },
  { id: 'spotify', name: 'Spotify', category: 'Entertainment' },
  { id: 'nintendo-eshop', name: 'Nintendo eShop', category: 'Gaming' },
  { id: 'walmart', name: 'Walmart', category: 'Shopping' },
  { id: 'other', name: 'Other gift card', category: 'Other' },
]

export function getGiftCardBrandName(brandId: string): string {
  return (
    GIFT_CARD_BRANDS.find((brand) => brand.id === brandId)?.name ??
    (brandId || 'Gift card')
  )
}
