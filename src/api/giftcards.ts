import { api } from './client'
import type { GiftCard, RedemptionReceipt, RedemptionRequest } from './types'

export async function validateGiftCard(code: string): Promise<GiftCard> {
  const { data } = await api.post<GiftCard>('/api/giftcards/validate', { code })
  return data
}

export async function getGiftCardBalance(code: string): Promise<GiftCard> {
  const { data } = await api.post<GiftCard>('/api/giftcards/balance', { code })
  return data
}

export async function redeemGiftCard(
  request: RedemptionRequest,
  idempotencyKey: string,
): Promise<RedemptionReceipt> {
  const { data } = await api.post<RedemptionReceipt>('/api/giftcards/redeem', request, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data
}
