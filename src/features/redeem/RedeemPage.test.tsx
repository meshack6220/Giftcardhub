import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { server } from '../../mocks/server'
import { RedeemPage } from './RedeemPage'
import { login } from '../../api/auth'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())

function renderRedeemPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RedeemPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('redeem flow', () => {
  it('validates, reviews, and redeems a card to the wallet', async () => {
    const user = userEvent.setup()
    await login({ email: 'alex@example.com', password: 'demo-password' })
    renderRedeemPage()
    await user.click(screen.getByRole('radio', { name: /steam wallet/i }))
    await user.type(screen.getByLabelText('Gift card code'), 'gift2025abcd1234')
    expect(screen.getByLabelText('Gift card code')).toHaveValue('GIFT-2025-ABCD-1234')
    await user.click(screen.getByRole('button', { name: /validate gift card/i }))
    expect(await screen.findByText('$50.00')).toBeInTheDocument()
    expect(screen.getByText('••••-••••-••••-1234')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /choose delivery/i }))
    await user.click(screen.getByRole('button', { name: /confirm redemption/i }))
    expect(
      await screen.findByRole('heading', { name: /redemption complete/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/RDM-/)).toBeInTheDocument()
  })

  it('shows a distinct already-redeemed state', async () => {
    const user = userEvent.setup()
    await login({ email: 'alex@example.com', password: 'demo-password' })
    renderRedeemPage()
    await user.click(screen.getByRole('radio', { name: /amazon/i }))
    await user.type(screen.getByLabelText('Gift card code'), 'REDEEMED12345678')
    await user.click(screen.getByRole('button', { name: /validate gift card/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/already redeemed/i)
  })

  it('rejects a code when the selected brand does not match', async () => {
    const user = userEvent.setup()
    await login({ email: 'alex@example.com', password: 'demo-password' })
    renderRedeemPage()
    await user.click(screen.getByRole('radio', { name: /amazon/i }))
    await user.type(screen.getByLabelText('Gift card code'), 'GIFT-2025-ABCD-1234')
    await user.click(screen.getByRole('button', { name: /validate gift card/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t find/i)
  })
})
