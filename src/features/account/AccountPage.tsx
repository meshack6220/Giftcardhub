import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Download, LogOut, Wallet } from 'lucide-react'
import { getMe, getRedemptions } from '../../api/account'
import { logout } from '../../api/auth'
import { getApiError } from '../../api/client'
import { Button, Card, EmptyState, Skeleton, Alert } from '../../components/ui'
import { formatCurrency } from '../../lib/code'
import { getGiftCardBrandName } from '../../lib/giftCardBrands'

export function AccountPage() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const profile = useQuery({ queryKey: ['me'], queryFn: getMe })
  const history = useQuery({
    queryKey: ['redemptions', page, status],
    queryFn: () => getRedemptions({ page, limit: 5, status: status || undefined }),
  })

  async function handleLogout() {
    await logout()
    window.location.assign('/login')
  }

  if (profile.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-12">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (profile.isError) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <Alert
          title={
            getApiError(profile.error).code === 'NETWORK_ERROR'
              ? 'Connection problem'
              : 'Account unavailable'
          }
          action={<Button onClick={() => void profile.refetch()}>Retry</Button>}
        >
          {getApiError(profile.error).message}
        </Alert>
      </div>
    )
  }
  if (!profile.data) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16">
        <Alert title="Account unavailable">
          Your account details were not returned. Please try again.
        </Alert>
      </div>
    )
  }

  const user = profile.data
  const pageCount = history.data?.totalPages ?? 1
  const rows = history.data?.items ?? []
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-forest">Your Giftly</p>
          <h1 className="mt-1 text-3xl font-bold text-ink dark:text-white">
            Hello, {user.name}
          </h1>
          <p className="mt-2 text-muted">Your gifts, all in one place.</p>
        </div>
        <Button type="button" variant="ghost" onClick={handleLogout}>
          <LogOut size={16} /> Sign out
        </Button>
      </div>
      <Card className="mb-8 overflow-hidden bg-forest text-white dark:bg-[#174f3b]">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm text-white/75">
              <Wallet size={16} /> Wallet balance
            </p>
            <p className="mt-2 text-4xl font-bold">
              {formatCurrency(user.walletBalance, 'USD')}
            </p>
            <p className="mt-2 text-sm text-white/75">{user.email}</p>
          </div>
          <Link to="/redeem">
            <Button variant="secondary" className="self-start sm:self-auto">
              Redeem a card <ArrowRight size={16} />
            </Button>
          </Link>
        </div>
      </Card>
      <section aria-labelledby="history-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="history-heading"
              className="text-xl font-bold text-ink dark:text-white"
            >
              Redemption history
            </h2>
            <p className="mt-1 text-sm text-muted">Your recent gift card activity.</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted">
            Filter{' '}
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-line bg-white px-3 py-2 text-ink focus:ring-2 focus:ring-forest dark:border-gray-700 dark:bg-[#1d2923] dark:text-white"
            >
              <option value="">All activity</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </label>
        </div>
        {history.isLoading ? (
          <Card>
            <Skeleton className="h-40 w-full" />
          </Card>
        ) : history.isError ? (
          <Alert
            title="Couldn’t load your history"
            action={
              <Button variant="secondary" onClick={() => void history.refetch()}>
                Retry
              </Button>
            }
          >
            {getApiError(history.error).message}
          </Alert>
        ) : !rows.length ? (
          <Card>
            <EmptyState
              title="No redemptions yet"
              description="Once you redeem a gift card, it’ll show up here."
              action={
                <Link to="/redeem">
                  <Button>Redeem your first card</Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-cream text-xs uppercase tracking-wide text-muted dark:bg-[#141d17]">
                  <tr>
                    <th scope="col" className="px-6 py-4 font-semibold">
                      Receipt
                    </th>
                    <th scope="col" className="px-6 py-4 font-semibold">
                      Gift card
                    </th>
                    <th scope="col" className="px-6 py-4 font-semibold">
                      Date
                    </th>
                    <th scope="col" className="px-6 py-4 font-semibold">
                      Destination
                    </th>
                    <th scope="col" className="px-6 py-4 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-6 py-4 text-right font-semibold">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line dark:divide-gray-700">
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-4 font-mono font-medium text-ink dark:text-white">
                        {item.id}
                      </td>
                      <td className="px-6 py-4 text-muted">
                        {getGiftCardBrandName(item.brandId)}
                      </td>
                      <td className="px-6 py-4 text-muted">
                        {new Date(item.redeemedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-muted">{item.destination}</td>
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {item.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-ink dark:text-white">
                        {formatCurrency(item.amount, item.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-line px-6 py-4 text-sm dark:border-gray-700">
              <span className="text-muted">
                Page {page} of {pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="!min-h-9 !px-3"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  <ArrowLeft size={15} /> Previous
                </Button>
                <Button
                  variant="secondary"
                  className="!min-h-9 !px-3"
                  disabled={page >= pageCount}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next <ArrowRight size={15} />
                </Button>
              </div>
            </div>
          </Card>
        )}
      </section>
      <p className="mt-5 flex items-center gap-2 text-xs text-muted">
        <Download size={14} /> Need a receipt? Your confirmation email includes a
        downloadable copy.
      </p>
    </div>
  )
}
