import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, Leaf } from 'lucide-react'
import {
  login,
  register,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../../api/auth'
import { getApiError } from '../../api/client'
import { Alert, Button, Card, Input } from '../../components/ui'
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../../lib/validation'

const verificationSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
})

type LoginValues = z.infer<typeof loginSchema>
type RegisterValues = z.infer<typeof registerSchema>
type ForgotValues = z.infer<typeof forgotPasswordSchema>
type VerificationValues = z.infer<typeof verificationSchema>
type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

export function AuthPage() {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [verificationEmail, setVerificationEmail] = useState('')
  const [verificationNotice, setVerificationNotice] = useState('')
  const [verificationIssue, setVerificationIssue] = useState<
    'delivery_failed' | 'existing_account' | null
  >(null)
  const page =
    pathname === '/register'
      ? 'register'
      : pathname === '/forgot-password'
        ? 'forgot'
        : pathname === '/reset-password'
          ? 'reset'
          : 'login'

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', name: '' },
  })
  const forgotForm = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })
  const verificationForm = useForm<VerificationValues>({
    resolver: zodResolver(verificationSchema),
    defaultValues: { code: '' },
  })
  const resetForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })

  const loginMutation = useMutation({ mutationFn: login })
  const registerMutation = useMutation({ mutationFn: register })
  const verifyMutation = useMutation({ mutationFn: verifyEmail })
  const resendMutation = useMutation({ mutationFn: resendVerification })
  const forgotMutation = useMutation({ mutationFn: requestPasswordReset })
  const resetMutation = useMutation({ mutationFn: resetPassword })
  const isPending =
    loginMutation.isPending ||
    registerMutation.isPending ||
    verifyMutation.isPending ||
    resendMutation.isPending ||
    forgotMutation.isPending ||
    resetMutation.isPending

  function getReturnPath(): string {
    const from = (state as { from?: { pathname?: string } } | null)?.from?.pathname
    return from?.startsWith('/') && !from.startsWith('//') ? from : '/account'
  }

  async function submitLogin(values: LoginValues) {
    setErrorMessage('')
    try {
      await loginMutation.mutateAsync(values)
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate(getReturnPath(), { replace: true })
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    }
  }

  async function submitRegister(values: RegisterValues) {
    setErrorMessage('')
    try {
      const response = await registerMutation.mutateAsync(values)
      if (response.verificationRequired) {
        setVerificationEmail(response.email)
        setVerificationNotice('')
        setVerificationIssue(null)
      } else {
        setMessage('Your account is ready. Please sign in to continue.')
      }
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError.code === 'EMAIL_DELIVERY_FAILED') {
        setVerificationEmail(values.email)
        setVerificationNotice('')
        setVerificationIssue('delivery_failed')
        return
      }
      if (apiError.code === 'EMAIL_ALREADY_REGISTERED') {
        setVerificationEmail(values.email)
        setVerificationNotice('')
        setVerificationIssue('existing_account')
        return
      }
      setErrorMessage(apiError.message)
    }
  }

  async function submitVerification({ code }: VerificationValues) {
    setErrorMessage('')
    try {
      await verifyMutation.mutateAsync({ email: verificationEmail, code })
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate(getReturnPath(), { replace: true })
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    }
  }

  async function resendCode() {
    setErrorMessage('')
    setVerificationNotice('')
    try {
      await resendMutation.mutateAsync(verificationEmail)
      setVerificationNotice(
        'If this account still needs verification, a new code is queued for delivery. Check your inbox shortly.',
      )
      setVerificationIssue(null)
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    }
  }

  async function submitForgot(values: ForgotValues) {
    setErrorMessage('')
    try {
      await forgotMutation.mutateAsync(values)
      setMessage(
        'If an account exists for that email, we’ll send password reset instructions.',
      )
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    }
  }

  async function submitReset(values: ResetPasswordValues) {
    setErrorMessage('')
    const token = new URLSearchParams(search).get('token')
    if (!token) {
      setErrorMessage('This password reset link is invalid or expired.')
      return
    }
    try {
      await resetMutation.mutateAsync({ token, newPassword: values.newPassword })
      setMessage('Your password has been updated. Sign in with your new password.')
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    }
  }

  const verifying = page === 'register' && Boolean(verificationEmail)
  const title = verifying
    ? 'Verify your email'
    : page === 'register'
      ? 'Create your account'
      : page === 'forgot'
        ? 'Reset your password'
        : page === 'reset'
          ? 'Choose a new password'
          : 'Welcome back'
  const subtitle = verifying
    ? `Enter the 6-digit code for ${verificationEmail}. You can request another below.`
    : page === 'register'
      ? 'Create an account to securely redeem and check gift cards.'
      : page === 'forgot'
        ? 'We’ll email you a secure reset link.'
        : page === 'reset'
          ? 'Choose a new password for your Giftly account.'
          : 'Sign in to see your wallet and gift history.'

  return (
    <div className="mx-auto max-w-md px-5 py-14">
      <div className="mb-7 text-center">
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest">
          <Leaf size={22} />
        </span>
        <h1 className="text-3xl font-bold text-ink dark:text-white">{title}</h1>
        <p className="mt-2 text-muted">{subtitle}</p>
      </div>
      <Card>
        {errorMessage && (
          <div className="mb-5">
            <Alert title="We couldn’t complete that request">{errorMessage}</Alert>
          </div>
        )}
        {message ? (
          <div className="space-y-5">
            <Alert title="You’re all set" tone="success">
              {message}
            </Alert>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm font-semibold text-forest"
            >
              <ArrowLeft size={16} /> Back to sign in
            </Link>
          </div>
        ) : verifying ? (
          <div className="space-y-4">
            {verificationIssue ? (
              <Alert
                title={
                  verificationIssue === 'delivery_failed'
                    ? 'Email delivery failed'
                    : 'Account already exists'
                }
                tone="warning"
              >
                {verificationIssue === 'delivery_failed'
                  ? 'Your account was created, but the verification code could not be delivered. After correcting the email settings, request a new code.'
                  : 'If this is your account and it is not verified yet, request a new code. If it is already verified, sign in instead.'}
                {verificationIssue === 'existing_account' && (
                  <Link className="ml-1 font-semibold underline" to="/login">
                    Sign in
                  </Link>
                )}
              </Alert>
            ) : (
              <Alert title="Check your inbox" tone="info">
                Verify your email before you can sign in or use gift card features.
              </Alert>
            )}
            {verificationNotice && (
              <Alert title="Code request received" tone="info">
                {verificationNotice}
              </Alert>
            )}
            <form
              onSubmit={verificationForm.handleSubmit(submitVerification)}
              noValidate
              className="space-y-4"
            >
              <Input
                label="6-digit verification code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                {...verificationForm.register('code')}
                error={verificationForm.formState.errors.code?.message}
              />
              <Button className="w-full" loading={verifyMutation.isPending}>
                Verify email <ArrowRight size={16} />
              </Button>
            </form>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              loading={resendMutation.isPending}
              onClick={resendCode}
            >
              Resend code
            </Button>
            <button
              type="button"
              className="w-full text-center text-sm font-semibold text-muted hover:text-forest"
              onClick={() => {
                setVerificationEmail('')
                setErrorMessage('')
                setVerificationNotice('')
                setVerificationIssue(null)
              }}
            >
              Use a different email
            </button>
          </div>
        ) : page === 'register' ? (
          <form
            onSubmit={registerForm.handleSubmit(submitRegister)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Full name"
              autoComplete="name"
              {...registerForm.register('name')}
              error={registerForm.formState.errors.name?.message}
            />
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              {...registerForm.register('email')}
              error={registerForm.formState.errors.email?.message}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              {...registerForm.register('password')}
              error={registerForm.formState.errors.password?.message}
              hint="Use at least 8 characters."
            />
            <Button className="w-full" loading={isPending}>
              Create account <ArrowRight size={16} />
            </Button>
          </form>
        ) : page === 'forgot' ? (
          <form
            onSubmit={forgotForm.handleSubmit(submitForgot)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              {...forgotForm.register('email')}
              error={forgotForm.formState.errors.email?.message}
            />
            <Button className="w-full" loading={isPending}>
              Send reset link <ArrowRight size={16} />
            </Button>
          </form>
        ) : page === 'reset' ? (
          <form
            onSubmit={resetForm.handleSubmit(submitReset)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              {...resetForm.register('newPassword')}
              error={resetForm.formState.errors.newPassword?.message}
              hint="Use at least 8 characters."
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              {...resetForm.register('confirmPassword')}
              error={resetForm.formState.errors.confirmPassword?.message}
            />
            <Button className="w-full" loading={resetMutation.isPending}>
              Update password <ArrowRight size={16} />
            </Button>
          </form>
        ) : (
          <form
            onSubmit={loginForm.handleSubmit(submitLogin)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              {...loginForm.register('email')}
              error={loginForm.formState.errors.email?.message}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              {...loginForm.register('password')}
              error={loginForm.formState.errors.password?.message}
            />
            <div className="text-right">
              <Link
                to="/forgot-password"
                className="text-sm font-semibold text-forest hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Button className="w-full" loading={isPending}>
              Sign in <ArrowRight size={16} />
            </Button>
          </form>
        )}
        {!message && !verifying && (
          <p className="mt-6 text-center text-sm text-muted">
            {page === 'register' ? 'Already have an account? ' : 'New to Giftly? '}
            <Link
              className="font-semibold text-forest hover:underline"
              to={page === 'register' ? '/login' : '/register'}
            >
              {page === 'register' ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        )}
      </Card>
    </div>
  )
}
