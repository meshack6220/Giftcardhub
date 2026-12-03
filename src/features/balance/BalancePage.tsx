import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { ArrowRight, Wallet } from 'lucide-react'
import { getGiftCardBalance } from '../../api/giftcards'
import { getApiError } from '../../api/client'
import type { GiftCard } from '../../api/types'
import { GiftCardBrandSelector } from '../../components/GiftCardBrandSelector'
import { Alert, Button, Card, CodeInput } from '../../components/ui'
import { formatCurrency, maskGiftCardCode, normalizeGiftCardCode } from '../../lib/code'
import { getGiftCardBrandName } from '../../lib/giftCardBrands'
import { codeSchema } from '../../lib/validation'
import { z } from 'zod'

const balanceSchema = z.object({ code: codeSchema })

export function BalancePage() {
  const [result, setResult] = useState<GiftCard | null>(null)
  const [checkedCode, setCheckedCode] = useState<string | null>(null)
  const [brandId, setBrandId] = useState('')
  const [brandError, setBrandError] = useState('')
  const [apiError, setApiError] = useState<{
    code: string
    message: string
    retryAfter?: number
  } | null>(null)
  const [countdown, setCountdown] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ code: string }>({
    resolver: zodResolver(balanceSchema),
    defaultValues: { code: '' },
  })
  const lookup = useMutation({ mutationFn: getGiftCardBalance })

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [countdown])

  async function submit({ code }: { code: string }) {
    setApiError(null)
    setResult(null)
    if (!brandId) {
      setBrandError('Select the brand shown on your gift card.')
      return
    }
    setBrandError('')
    try {
      const card = await lookup.mutateAsync({ code, brandId })
      setCheckedCode(code)
      if (card.status === 'invalid')
        setApiError({
          code: 'INVALID_CODE',
          message: 'We couldn’t find a gift card with that code.',
        })
      else setResult(card)
    } catch (error) {
      const parsed = getApiError(error)
      setApiError(parsed)
      if (parsed.code === 'RATE_LIMITED') setCountdown(parsed.retryAfter ?? 30)
    }
  }

  const statusText =
    result?.status === 'expired'
      ? 'Expired'
      : result?.status === 'redeemed'
        ? 'Redeemed'
        : 'Active'
  return (
    <div className="mx-auto max-w-2xl px-5 py-14">
      <div className="mb-8 text-center">
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest">
          <Wallet aria-hidden="true" />
        </span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-bold text-ink focus:outline-none dark:text-white sm:text-4xl"
        >
          Check your gift card balance
        </h1>
        <p className="mt-3 text-muted">
          Look up the remaining value and expiry date without redeeming.
        </p>
      </div>
      <Card>
        <form className="space-y-5" noValidate onSubmit={handleSubmit(submit)}>
          <GiftCardBrandSelector
            value={brandId}
            onChange={(value) => {
              setBrandId(value)
              setBrandError('')
              setApiError(null)
              if (checkedCode) {
                reset({ code: '' })
                setCheckedCode(null)
                setResult(null)
              }
            }}
            error={brandError}
          />
          <Controller
            name="code"
            control={control}
            render={({ field }) => (
              <CodeInput
                {...field}
                label="Gift card code"
                placeholder="Enter your card code"
                value={checkedCode ? maskGiftCardCode(checkedCode) : field.value}
                readOnly={Boolean(checkedCode)}
                error={errors.code?.message}
                onChange={(event) =>
                  field.onChange(normalizeGiftCardCode(event.target.value))
                }
              />
            )}
          />
          <div
            data-testid="captcha-placeholder"
            className="rounded-xl border border-line bg-cream p-4 text-sm text-muted dark:border-gray-700 dark:bg-[#141d17]"
          >
            CAPTCHA verification appears here when enabled
          </div>
          {apiError && (
            <Alert
              title={
                apiError.code === 'RATE_LIMITED'
                  ? 'Too many attempts'
                  : apiError.code === 'NETWORK_ERROR'
                    ? 'Connection problem'
                    : apiError.code === 'SERVER_ERROR'
                      ? 'Something went wrong'
                      : 'We couldn’t check this card'
              }
              action={
                <Button
                  type="button"
                  variant="secondary"
                  disabled={countdown > 0}
                  onClick={handleSubmit(submit)}
                >
                  {apiError.code === 'RATE_LIMITED' && countdown > 0
                    ? `Try again in ${countdown}s`
                    : 'Retry'}
                </Button>
              }
            >
              {apiError.message}
            </Alert>
          )}
          {result && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-line bg-cream p-5 dark:border-gray-700 dark:bg-[#141d17]"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">Available value</span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${result.status === 'valid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                >
                  {statusText}
                </span>
              </div>
              <p className="mt-2 text-4xl font-bold text-forest">
                {formatCurrency(result.value, result.currency)}
              </p>
              <p className="mt-2 text-sm font-medium text-ink dark:text-white">
                {getGiftCardBrandName(result.brandId)}
              </p>
              <p className="mt-3 text-sm text-muted">
                Expires {new Date(result.expiresAt).toLocaleDateString()}
              </p>
            </div>
          )}
          {checkedCode ? (
            <Button
              className="w-full"
              type="button"
              variant="secondary"
              onClick={() => {
                reset({ code: '' })
                setCheckedCode(null)
                setResult(null)
                setApiError(null)
                setBrandError('')
              }}
            >
              Check another card <ArrowRight size={16} />
            </Button>
          ) : (
            <Button
              className="w-full"
              loading={lookup.isPending}
              disabled={countdown > 0}
            >
              Check balance <ArrowRight size={16} />
            </Button>
          )}
        </form>
      </Card>
    </div>
  )
}
