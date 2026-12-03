import { api } from './client'
import type {
  GiftCard,
  GiftCardLookupRequest,
  RedemptionReceipt,
  RedemptionRequest,
} from './types'

export async function validateGiftCard(
  request: GiftCardLookupRequest,
): Promise<GiftCard> {
  const { data } = await api.post<GiftCard>('/api/giftcards/validate', request)
  return data
}

export async function getGiftCardBalance(
  request: GiftCardLookupRequest,
): Promise<GiftCard> {
  const { data } = await api.post<GiftCard>('/api/giftcards/balance', request)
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
