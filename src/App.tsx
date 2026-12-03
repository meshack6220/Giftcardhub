import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/layout'
import { Skeleton } from './components/ui'
import { VerifiedRoute } from './features/auth/VerifiedRoute'

const HomePage = lazy(() =>
  import('./pages/HomePage').then((module) => ({ default: module.HomePage })),
)
const RedeemPage = lazy(() =>
  import('./features/redeem/RedeemPage').then((module) => ({
    default: module.RedeemPage,
  })),
)
const BalancePage = lazy(() =>
  import('./features/balance/BalancePage').then((module) => ({
    default: module.BalancePage,
  })),
)
const AuthPage = lazy(() =>
  import('./features/auth/AuthPage').then((module) => ({ default: module.AuthPage })),
)
const AccountPage = lazy(() =>
  import('./features/account/AccountPage').then((module) => ({
    default: module.AccountPage,
  })),
)
const HelpPage = lazy(() =>
  import('./pages/HelpPage').then((module) => ({ default: module.HelpPage })),
)
const LegalPage = lazy(() =>
  import('./pages/LegalPage').then((module) => ({ default: module.LegalPage })),
)
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
})

function PageFallback() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-14" aria-label="Loading page">
      <Skeleton className="mx-auto h-10 w-2/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="login" element={<AuthPage />} />
              <Route path="register" element={<AuthPage />} />
              <Route path="forgot-password" element={<AuthPage />} />
              <Route path="reset-password" element={<AuthPage />} />
              <Route element={<VerifiedRoute />}>
                <Route path="redeem" element={<RedeemPage />} />
                <Route path="balance" element={<BalancePage />} />
                <Route path="account" element={<AccountPage />} />
              </Route>
              <Route path="help" element={<HelpPage />} />
              <Route path="terms" element={<LegalPage />} />
              <Route path="privacy" element={<LegalPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
