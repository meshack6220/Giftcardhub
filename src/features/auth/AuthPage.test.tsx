import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { server } from '../../mocks/server'
import { AuthPage } from './AuthPage'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())

function renderRegistration() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<AuthPage />} />
          <Route path="/account" element={<h1>Verified account</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('registration verification', () => {
  it('lets users recover when verification email delivery fails', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json(
          {
            error: {
              code: 'EMAIL_DELIVERY_FAILED',
              message: 'We could not send your verification email.',
            },
          },
          { status: 503 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderRegistration()

    await user.type(screen.getByLabelText('Full name'), 'Jamie Example')
    await user.type(screen.getByLabelText('Email address'), 'jamie@example.com')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(
      await screen.findByRole('heading', { name: 'Verify your email' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/your account was created, but the verification code/i),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /resend code/i }))
    expect(await screen.findByText(/code request received/i)).toBeInTheDocument()
  })

  it('offers email verification when the account was already created', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json(
          {
            error: {
              code: 'EMAIL_ALREADY_REGISTERED',
              message: 'An account already exists for that email.',
            },
          },
          { status: 409 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderRegistration()

    await user.type(screen.getByLabelText('Full name'), 'Jamie Example')
    await user.type(screen.getByLabelText('Email address'), 'jamie@example.com')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(
      await screen.findByRole('heading', { name: 'Verify your email' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/login',
    )
    await user.click(screen.getByRole('button', { name: /resend code/i }))
    expect(await screen.findByText(/code request received/i)).toBeInTheDocument()
  })

  it('requires a valid email code before opening the account', async () => {
    const user = userEvent.setup()
    renderRegistration()

    await user.type(screen.getByLabelText('Full name'), 'Jamie Example')
    await user.type(screen.getByLabelText('Email address'), 'jamie@example.com')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(
      await screen.findByRole('heading', { name: 'Verify your email' }),
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText('6-digit verification code'), '000000')
    await user.click(screen.getByRole('button', { name: /verify email/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/incorrect or expired/i)

    const code = screen.getByLabelText('6-digit verification code')
    await user.clear(code)
    await user.type(code, '123456')
    await user.click(screen.getByRole('button', { name: /verify email/i }))
    expect(
      await screen.findByRole('heading', { name: 'Verified account' }),
    ).toBeInTheDocument()
  })
})
