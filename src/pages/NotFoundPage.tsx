import { Link } from 'react-router-dom'
import { ArrowLeft, SearchX } from 'lucide-react'
import { Button } from '../components/ui'

export function NotFoundPage() {
  return (
    <div className="mx-auto grid min-h-[55vh] max-w-xl content-center justify-items-center px-5 py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-mint text-forest">
        <SearchX size={30} />
      </span>
      <p className="mt-5 text-sm font-bold uppercase tracking-widest text-forest">
        404 · Page not found
      </p>
      <h1 className="mt-2 text-3xl font-bold text-ink dark:text-white">
        This page took a wrong turn.
      </h1>
      <p className="mt-3 text-muted">The link may be old or the page may have moved.</p>
      <Link to="/" className="mt-6">
        <Button>
          <ArrowLeft size={16} /> Back to home
        </Button>
      </Link>
    </div>
  )
}
