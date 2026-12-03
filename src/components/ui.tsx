import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  forwardRef,
  useEffect,
  useRef,
} from 'react'
import { Check, ChevronDown, LoaderCircle, X } from 'lucide-react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost'
  loading?: boolean
}

export function Button({
  variant = 'primary',
  loading,
  className = '',
  children,
  disabled,
  ...props
}: ButtonProps) {
  const styles = {
    primary: 'bg-forest text-white hover:bg-[#10583e] shadow-sm',
    secondary:
      'border border-line bg-white text-ink hover:bg-cream dark:bg-[#1d2923] dark:text-white',
    ghost: 'text-muted hover:bg-mint hover:text-forest dark:hover:bg-[#21372b]',
  }
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${styles[variant]} ${className}`}
    >
      {loading && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
  hint?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, className = '', ...props },
  ref,
) {
  const inputId = id ?? props.name
  const errorId = `${inputId}-error`
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-ink dark:text-gray-100"
      >
        {label}
      </label>
      <input
        {...props}
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`min-h-12 w-full rounded-xl border bg-white px-4 text-ink outline-none transition placeholder:text-gray-400 focus:border-forest focus:ring-2 focus:ring-forest/15 dark:border-[#35433a] dark:bg-[#1d2923] dark:text-white ${error ? 'border-red-500' : 'border-line'} ${className}`}
      />
      {error ? (
        <p id={errorId} className="text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  )
})

type CodeInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
}

export const CodeInput = forwardRef<HTMLInputElement, CodeInputProps>(function CodeInput(
  { label, error, id = 'gift-card-code', ...props },
  ref,
) {
  const errorId = `${id}-error`
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-ink dark:text-gray-100"
      >
        {label}
      </label>
      <input
        {...props}
        ref={ref}
        id={id}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : 'code-format'}
        className={`min-h-14 w-full rounded-xl border bg-white px-4 font-mono text-lg tracking-[0.12em] text-ink outline-none transition placeholder:text-gray-400 focus:border-forest focus:ring-2 focus:ring-forest/15 dark:border-[#35433a] dark:bg-[#1d2923] dark:text-white ${error ? 'border-red-500' : 'border-line'}`}
      />
      {error ? (
        <p id={errorId} className="text-sm text-red-600">
          {error}
        </p>
      ) : (
        <p id="code-format" className="text-sm text-muted">
          8–32 letters or numbers; spaces and dashes are optional
        </p>
      )}
    </div>
  )
})

export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`rounded-card border border-line bg-white p-6 shadow-soft dark:border-[#2b3930] dark:bg-[#18221c] sm:p-8 ${className}`}
    >
      {children}
    </section>
  )
}

export function Alert({
  title,
  children,
  tone = 'error',
  action,
}: {
  title: string
  children?: ReactNode
  tone?: 'error' | 'info' | 'success' | 'warning'
  action?: ReactNode
}) {
  const colors = {
    error:
      'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200',
    info: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200',
    success:
      'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200',
    warning:
      'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200',
  }
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={`rounded-xl border p-4 ${colors[tone]}`}
    >
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm opacity-90">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-gray-200 dark:bg-gray-700 ${className}`}
    />
  )
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol
      aria-label="Redemption progress"
      className="mb-8 flex items-center justify-between gap-2"
    >
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? 'step' : undefined}
          className="flex flex-1 items-center gap-2"
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${index < current ? 'bg-forest text-white' : index === current ? 'bg-mint text-forest ring-2 ring-forest' : 'bg-gray-100 text-gray-500 dark:bg-gray-800'}`}
          >
            {index < current ? <Check aria-hidden="true" size={16} /> : index + 1}
          </span>
          <span
            className={`hidden text-xs font-medium sm:block ${index === current ? 'text-ink dark:text-white' : 'text-muted'}`}
          >
            {step}
          </span>
          {index < steps.length - 1 && (
            <span className="h-px flex-1 bg-line dark:bg-gray-700" />
          )}
        </li>
      ))}
    </ol>
  )
}

export function Accordion({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-line dark:divide-gray-700">
      {items.map((item) => (
        <details key={item.question} className="group py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest dark:text-white">
            {item.question}
            <ChevronDown
              aria-hidden="true"
              className="shrink-0 transition-transform group-open:rotate-180"
              size={18}
            />
          </summary>
          <p className="pt-3 text-sm leading-6 text-muted">{item.answer}</p>
        </details>
      ))}
    </div>
  )
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="w-full max-w-lg rounded-card bg-white p-6 shadow-xl dark:bg-[#18221c]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="modal-title" className="text-lg font-bold text-ink dark:text-white">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-muted hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-forest dark:hover:bg-gray-800"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function Toast({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timer)
  }, [onDismiss])
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-xl"
    >
      <Check size={18} className="text-emerald-300" />
      {message}
      <button aria-label="Dismiss notification" onClick={onDismiss}>
        <X size={16} />
      </button>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center dark:border-gray-700">
      <p className="font-semibold text-ink dark:text-white">{title}</p>
      <p className="mt-2 text-sm text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
