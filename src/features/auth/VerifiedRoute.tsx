import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getMe } from '../../api/account'
import { Skeleton } from '../../components/ui'

export function VerifiedRoute() {
  const location = useLocation()
  const account = useQuery({ queryKey: ['me'], queryFn: getMe })

  if (account.isLoading) {
    return (
      <div
        className="mx-auto max-w-4xl space-y-5 px-5 py-14"
        aria-label="Checking account"
      >
        <Skeleton className="mx-auto h-10 w-2/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (account.isError || !account.data?.isVerified) {
    return (
      <Navigate to="/login" replace state={{ from: { pathname: location.pathname } }} />
    )
  }

  return <Outlet />
}
