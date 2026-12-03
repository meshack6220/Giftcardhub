import { Link, NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Leaf, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './ui'

export function Layout() {
  const { t, i18n } = useTranslation()
  const [dark, setDark] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('giftcard-theme')
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const active = saved ? saved === 'dark' : prefersDark
    document.documentElement.classList.toggle('dark', active)
    setDark(active)
  }, [])

  function toggleTheme() {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('giftcard-theme', next ? 'dark' : 'light')
    setDark(next)
  }

  return (
    <div className="min-h-screen bg-cream text-ink transition-colors dark:bg-[#101813] dark:text-white">
      <header className="border-b border-line bg-white/90 dark:border-[#26342b] dark:bg-[#121b16]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link
            to="/"
            className="flex items-center gap-2 font-bold tracking-tight text-ink dark:text-white"
            aria-label="Giftly home"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint text-forest">
              <Leaf size={19} aria-hidden="true" />
            </span>
            Giftly
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
            <NavLink
              className="text-sm font-medium text-muted hover:text-forest"
              to="/redeem"
            >
              {t('nav.redeem')}
            </NavLink>
            <NavLink
              className="text-sm font-medium text-muted hover:text-forest"
              to="/balance"
            >
              {t('nav.balance')}
            </NavLink>
            <NavLink
              className="text-sm font-medium text-muted hover:text-forest"
              to="/help"
            >
              {t('nav.help')}
            </NavLink>
            <NavLink
              className="text-sm font-medium text-muted hover:text-forest"
              to="/account"
            >
              {t('nav.account')}
            </NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void i18n.changeLanguage(i18n.language === 'en' ? 'es' : 'en')
              }
              aria-label="Change language"
              className="rounded-lg px-2 py-2 text-xs font-bold text-muted hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {i18n.language === 'en' ? 'EN' : 'ES'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg p-2 text-muted hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-forest dark:hover:bg-gray-800"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link
              to="/login"
              className="hidden text-sm font-semibold text-ink hover:text-forest dark:text-white sm:block"
            >
              {t('nav.signIn')}
            </Link>
            <Link to="/redeem">
              <Button className="hidden !min-h-10 !px-4 sm:inline-flex">
                {t('nav.getStarted')}
                <ArrowRight size={15} />
              </Button>
            </Link>
          </div>
        </div>
        <nav
          aria-label="Mobile navigation"
          className="flex justify-around border-t border-line px-2 py-2 md:hidden dark:border-[#26342b]"
        >
          <NavLink className="px-2 py-1 text-xs font-semibold text-muted" to="/redeem">
            {t('nav.redeem')}
          </NavLink>
          <NavLink className="px-2 py-1 text-xs font-semibold text-muted" to="/balance">
            {t('nav.balance')}
          </NavLink>
          <NavLink className="px-2 py-1 text-xs font-semibold text-muted" to="/help">
            {t('nav.help')}
          </NavLink>
          <NavLink className="px-2 py-1 text-xs font-semibold text-muted" to="/account">
            {t('nav.account')}
          </NavLink>
        </nav>
      </header>
      <main id="main-content">
        <Outlet />
      </main>
      <footer className="mt-20 border-t border-line bg-white dark:border-[#26342b] dark:bg-[#121b16]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Giftly. A little more joy, every day.</p>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-5">
            <Link to="/help" className="hover:text-forest">
              Help
            </Link>
            <Link to="/terms" className="hover:text-forest">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-forest">
              Privacy
            </Link>
            <Link to="/register" className="hover:text-forest">
              Create account
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
