import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { ArrowLeft, ArrowRight, Check, Gift, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { redeemGiftCard, validateGiftCard } from '../../api/giftcards'
import { getApiError } from '../../api/client'
import type { GiftCard, RedemptionReceipt, RedemptionRequest } from '../../api/types'
import { GiftCardBrandSelector } from '../../components/GiftCardBrandSelector'
import { Alert, Button, Card, CodeInput, Input, Stepper } from '../../components/ui'
import { formatCurrency, maskGiftCardCode, normalizeGiftCardCode } from '../../lib/code'
import { getGiftCardBrandName } from '../../lib/giftCardBrands'
import { emailSchema, redeemSchema } from '../../lib/validation'

type FormValues = { code: string }
type Destination = 'wallet' | 'email'

function createIdempotencyKey(): string {
  return crypto.randomUUID()
}

export function RedeemPage() {
  const [step, setStep] = useState(0)
  const [card, setCard] = useState<GiftCard | null>(null)
  const [brandId, setBrandId] = useState('')
  const [brandError, setBrandError] = useState('')
  const [receipt, setReceipt] = useState<RedemptionReceipt | null>(null)
  const [destination, setDestination] = useState<Destination>('wallet')
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState('')
  const [apiError, setApiError] = useState<{
    code: string
    message: string
    retryAfter?: number
  } | null>(null)
  const [countdown, setCountdown] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const idempotencyKeyRef = useRef<{ fingerprint: string; key: string } | null>(null)
  const {
    control,
    handleSubmit,
    getValues,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(redeemSchema),
    defaultValues: { code: '' },
  })

  const validation = useMutation({ mutationFn: validateGiftCard })
  const redemption = useMutation({
    mutationFn: (input: { request: RedemptionRequest; idempotencyKey: string }) =>
      redeemGiftCard(input.request, input.idempotencyKey),
  })

  useEffect(() => {
    headingRef.current?.focus()
  }, [step])

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [countdown])

  async function submitCode({ code }: FormValues) {
    setApiError(null)
    if (!brandId) {
      setBrandError('Select the brand shown on your gift card.')
      return
    }
    setBrandError('')
    try {
      const result = await validation.mutateAsync({ code, brandId })
      if (result.status !== 'valid') {
        const messages = {
          invalid: [
            'INVALID_CODE',
            'We couldn’t find a gift card with that code. Check it and try again.',
          ],
          redeemed: ['ALREADY_REDEEMED', 'This gift card has already been redeemed.'],
          expired: [
            'EXPIRED',
            'This gift card has expired and can no longer be redeemed.',
          ],
        } as const
        const [errorCode, message] = messages[result.status]
        setApiError({ code: errorCode, message })
        return
      }
      setCard(result)
      setStep(1)
    } catch (error) {
      const parsed = getApiError(error)
      setApiError(parsed)
      if (parsed.code === 'RATE_LIMITED') setCountdown(parsed.retryAfter ?? 30)
    }
  }

  async function submitRedemption() {
    if (destination === 'email') {
      const result = emailSchema.safeParse(email)
      if (!result.success) {
        setEmailError(result.error.issues[0]?.message ?? 'Enter a valid email address.')
        return
      }
    }
    setEmailError('')
    setApiError(null)
    const request = {
      code: getValues('code'),
      brandId,
      destination:
        destination === 'wallet'
          ? ({ type: 'wallet' } as const)
          : ({ type: 'email', email: email.trim() } as const),
    }
    const fingerprint = JSON.stringify(request)
    if (idempotencyKeyRef.current?.fingerprint !== fingerprint) {
      idempotencyKeyRef.current = { fingerprint, key: createIdempotencyKey() }
    }
    try {
      const result = await redemption.mutateAsync({
        request,
        idempotencyKey: idempotencyKeyRef.current.key,
      })
      setReceipt(result)
      idempotencyKeyRef.current = null
      setStep(3)
    } catch (error) {
      setApiError(getApiError(error))
    }
  }

  function redeemAnother() {
    reset()
    setCard(null)
    setReceipt(null)
    setEmail('')
    setEmailError('')
    setApiError(null)
    idempotencyKeyRef.current = null
    setStep(0)
  }

  const errorTitle: Record<string, string> = {
    INVALID_CODE: 'Gift card not found',
    ALREADY_REDEEMED: 'Already redeemed',
    EXPIRED: 'Gift card expired',
    RATE_LIMITED: 'Too many attempts',
    NETWORK_ERROR: 'Connection problem',
    SERVER_ERROR: 'Something went wrong',
    REDEEMED: 'Already redeemed',
    INVALID: 'Gift card not found',
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
      <div className="mb-8 text-center">
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest">
          <Gift aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-forest">
          Gift card redemption
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 text-3xl font-bold tracking-tight text-ink focus:outline-none dark:text-white sm:text-4xl"
        >
          {step === 3 ? 'You made someone’s day' : 'Redeem your gift card'}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-muted">
          Turn your gift into something you’ll love. It only takes a moment.
        </p>
      </div>
      {step < 3 && (
        <Stepper steps={['Enter code', 'Review', 'Delivery']} current={step} />
      )}

      <Card>
        {step === 0 && (
          <form onSubmit={handleSubmit(submitCode)} noValidate className="space-y-5">
            <GiftCardBrandSelector
              value={brandId}
              onChange={(value) => {
                setBrandId(value)
                setBrandError('')
                setApiError(null)
              }}
              error={brandError}
            />
            <div>
              <h2 className="text-lg font-bold text-ink dark:text-white">
                Enter your gift card code
              </h2>
              <p className="mt-1 text-sm text-muted">
                Enter the code exactly as shown on the card or in your delivery email.
              </p>
            </div>
            <Controller
              name="code"
              control={control}
              render={({ field }) => (
                <CodeInput
                  {...field}
                  label="Gift card code"
                  placeholder="Enter your card code"
                  error={errors.code?.message}
                  onChange={(event) =>
                    field.onChange(normalizeGiftCardCode(event.target.value))
                  }
                />
              )}
            />
            <div
              data-testid="captcha-placeholder"
              className="flex items-center gap-3 rounded-xl border border-line bg-cream p-4 text-sm text-muted dark:border-gray-700 dark:bg-[#141d17]"
            >
              <span
                aria-hidden="true"
                className="grid h-5 w-5 place-items-center rounded border border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800"
              />
              CAPTCHA verification appears here when enabled
            </div>
            {apiError && (
              <Alert
                title={errorTitle[apiError.code] ?? 'Something went wrong'}
                action={
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={countdown > 0}
                    onClick={handleSubmit(submitCode)}
                  >
                    {apiError.code === 'RATE_LIMITED' && countdown > 0
                      ? `Try again in ${countdown}s`
                      : 'Try again'}
                  </Button>
                }
              >
                {apiError.message}
              </Alert>
            )}
            <Button
              className="w-full"
              type="submit"
              loading={validation.isPending}
              disabled={countdown > 0}
            >
              Validate gift card <ArrowRight size={17} />
            </Button>
            <p className="flex items-center justify-center gap-2 text-xs text-muted">
              <ShieldCheck size={15} />
              Your code is encrypted and never stored on this device.
            </p>
          </form>
        )}

        {step === 1 && card && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-ink dark:text-white">
                Your gift card is ready
              </h2>
              <p className="mt-1 text-sm text-muted">
                Review the details before choosing where to send your gift.
              </p>
            </div>
            <div className="rounded-2xl bg-mint p-6 dark:bg-[#20382b]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-forest">
                    {getGiftCardBrandName(card.brandId)}
                  </p>
                  <p className="text-sm text-muted">Gift card value</p>
                  <p className="mt-1 text-4xl font-bold tracking-tight text-forest">
                    {formatCurrency(card.value, card.currency)}
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-forest dark:bg-[#15251b]">
                  Active
                </span>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-forest/10 pt-4 text-sm">
                <div>
                  <dt className="text-muted">Card code</dt>
                  <dd className="mt-1 font-mono font-semibold text-ink dark:text-white">
                    {maskGiftCardCode(getValues('code'))}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Expires</dt>
                  <dd className="mt-1 font-semibold text-ink dark:text-white">
                    {new Date(card.expiresAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setStep(0)
                  setCard(null)
                }}
              >
                <ArrowLeft size={16} /> Change code
              </Button>
              <Button type="button" onClick={() => setStep(2)}>
                Choose delivery <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && card && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-ink dark:text-white">
                Where should we send it?
              </h2>
              <p className="mt-1 text-sm text-muted">
                Choose how you’d like to receive your{' '}
                {formatCurrency(card.value, card.currency)}.
              </p>
            </div>
            <fieldset className="space-y-3">
              <legend className="sr-only">Delivery destination</legend>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${destination === 'wallet' ? 'border-forest bg-mint dark:bg-[#20382b]' : 'border-line dark:border-gray-700'}`}
              >
                <input
                  type="radio"
                  name="destination"
                  value="wallet"
                  checked={destination === 'wallet'}
                  onChange={() => setDestination('wallet')}
                  className="mt-1 accent-forest"
                />
                <span>
                  <span className="block font-semibold text-ink dark:text-white">
                    Add to my Giftly wallet
                  </span>
                  <span className="mt-1 block text-sm text-muted">
                    Ready to use on your next purchase.
                  </span>
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${destination === 'email' ? 'border-forest bg-mint dark:bg-[#20382b]' : 'border-line dark:border-gray-700'}`}
              >
                <input
                  type="radio"
                  name="destination"
                  value="email"
                  checked={destination === 'email'}
                  onChange={() => setDestination('email')}
                  className="mt-1 accent-forest"
                />
                <span>
                  <span className="block font-semibold text-ink dark:text-white">
                    Send to an email address
                  </span>
                  <span className="mt-1 block text-sm text-muted">
                    We’ll email the gift details securely.
                  </span>
                </span>
              </label>
            </fieldset>
            {destination === 'email' && (
              <Input
                label="Delivery email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={emailError}
                placeholder="you@example.com"
              />
            )}
            {apiError && (
              <Alert
                title={errorTitle[apiError.code] ?? 'Redemption failed'}
                action={
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={redemption.isPending}
                    onClick={submitRedemption}
                  >
                    Retry redemption
                  </Button>
                }
              >
                {apiError.message}
              </Alert>
            )}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button variant="secondary" type="button" onClick={() => setStep(1)}>
                <ArrowLeft size={16} /> Back
              </Button>
              <Button
                type="button"
                loading={redemption.isPending}
                onClick={submitRedemption}
              >
                Confirm redemption <Check size={17} />
              </Button>
            </div>
            <p className="text-center text-xs text-muted">
              By confirming, you agree to our{' '}
              <Link className="underline" to="/terms">
                Terms of Service
              </Link>
              .
            </p>
          </div>
        )}

        {step === 3 && receipt && (
          <div className="py-3 text-center">
            <span className="success-check mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Check size={32} strokeWidth={3} />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-ink dark:text-white">
              Redemption complete!
            </h2>
            <p className="mt-2 text-muted">
              Your gift is on its way. Thanks for using Giftly.
            </p>
            <div className="my-6 rounded-xl bg-cream p-5 text-left dark:bg-[#141d17]">
              <div className="flex justify-between gap-4 py-2 text-sm">
                <span className="text-muted">Gift card</span>
                <strong className="text-ink dark:text-white">
                  {getGiftCardBrandName(receipt.brandId)}
                </strong>
              </div>
              <div className="flex justify-between gap-4 py-2 text-sm">
                <span className="text-muted">Amount</span>
                <strong className="text-ink dark:text-white">
                  {formatCurrency(receipt.amount, receipt.currency)}
                </strong>
              </div>
              <div className="flex justify-between gap-4 border-t border-line py-2 text-sm dark:border-gray-700">
                <span className="text-muted">Receipt</span>
                <strong className="font-mono text-ink dark:text-white">
                  {receipt.redemptionId}
                </strong>
              </div>
              <div className="flex justify-between gap-4 border-t border-line py-2 text-sm dark:border-gray-700">
                <span className="text-muted">Date</span>
                <strong className="text-ink dark:text-white">
                  {new Date(receipt.redeemedAt).toLocaleString()}
                </strong>
              </div>
              {destination === 'wallet' && (
                <div className="flex justify-between gap-4 border-t border-line py-2 text-sm dark:border-gray-700">
                  <span className="text-muted">New wallet balance</span>
                  <strong className="text-ink dark:text-white">
                    {formatCurrency(receipt.newBalance, receipt.currency)}
                  </strong>
                </div>
              )}
            </div>
            <Button onClick={redeemAnother}>
              Redeem another card <ArrowRight size={16} />
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
