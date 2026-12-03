import { Link, useLocation } from 'react-router-dom'
import { Card } from '../components/ui'

const termsSections = [
  [
    'Using Giftly',
    'Giftly provides a convenient way to check and redeem eligible gift cards. You must provide accurate information and keep your card details private.',
  ],
  [
    'Gift card eligibility',
    'Cards must be valid, unused, and within their stated expiry period. The terms of the original issuer may also apply.',
  ],
  [
    'Wallet and delivery',
    'Wallet credits and email deliveries are processed according to the destination selected when you confirm a redemption.',
  ],
  ['Contact', 'For questions about these terms, visit our Help page.'],
]

const privacySections = [
  [
    'Information we use',
    'We use account details and transaction information to provide redemption, balance, and support services.',
  ],
  [
    'Gift card codes',
    'The frontend keeps gift card codes in memory only and never writes them to browser storage or application logs. A production backend should apply equivalent protections.',
  ],
  [
    'Cookies and security',
    'Authentication is designed for secure, httpOnly cookies. The frontend does not store access tokens in JavaScript.',
  ],
  [
    'Your choices',
    'You may contact support to ask about your account information or privacy choices.',
  ],
]

export function LegalPage() {
  const { pathname } = useLocation()
  const privacy = pathname === '/privacy'
  const title = privacy ? 'Privacy notice' : 'Terms of service'
  const sections = privacy ? privacySections : termsSections
  return (
    <div className="mx-auto max-w-3xl px-5 py-14">
      <p className="text-sm font-semibold uppercase tracking-wider text-forest">
        The fine print
      </p>
      <h1 className="mt-2 text-4xl font-bold text-ink dark:text-white">{title}</h1>
      <p className="mt-3 text-sm text-muted">Last updated: December 3, 2026</p>
      <Card className="mt-8 space-y-7">
        {sections.map(([heading, content]) => (
          <section key={heading}>
            <h2 className="text-lg font-bold text-ink dark:text-white">{heading}</h2>
            <p className="mt-2 leading-7 text-muted">{content}</p>
          </section>
        ))}
        <p className="border-t border-line pt-5 text-sm text-muted dark:border-gray-700">
          Questions?{' '}
          <Link to="/help" className="font-semibold text-forest underline">
            Contact support
          </Link>
          .
        </p>
      </Card>
    </div>
  )
}
