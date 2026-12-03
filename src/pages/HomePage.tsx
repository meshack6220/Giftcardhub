import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Clock3,
  Gift,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Accordion, Button, Card } from '../components/ui'

const faqs = [
  {
    question: 'How do I redeem a gift card?',
    answer:
      'Enter the 16-character code on the redeem page, confirm the card value, and choose a wallet or email delivery.',
  },
  {
    question: 'Can I check my balance without redeeming?',
    answer:
      'Yes. Use Check balance to see the available value, expiry date, and card status without making changes.',
  },
  {
    question: 'Is my gift card code secure?',
    answer:
      'Codes are handled in memory only, masked after validation, and sent securely over HTTPS when connected to your backend.',
  },
]

export function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-white dark:bg-[#121b16]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-32 h-[32rem] w-[32rem] rounded-full bg-mint blur-3xl dark:bg-forest/20"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:py-24 lg:grid-cols-[1.05fr_.95fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-mint px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-forest">
              <Sparkles size={14} /> A better way to enjoy your gift
            </span>
            <h1 className="mt-6 max-w-2xl text-4xl font-bold leading-tight tracking-tight text-ink dark:text-white sm:text-6xl">
              A little more joy is just a code away.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted">
              Redeem gift cards in a few simple steps. Add your balance to a wallet or
              send it straight to your inbox.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/redeem">
                <Button className="w-full sm:w-auto">
                  Redeem your gift card <ArrowRight size={17} />
                </Button>
              </Link>
              <Link to="/balance">
                <Button variant="secondary" className="w-full sm:w-auto">
                  Check card balance
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted">
              <span className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-forest" /> Secure by design
              </span>
              <span className="flex items-center gap-2">
                <Clock3 size={16} className="text-forest" /> Takes about a minute
              </span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -left-5 top-8 h-20 w-20 rounded-3xl bg-[#dcefe1] dark:bg-[#294b37]" />
            <Card className="relative rotate-1 border-0 bg-forest !p-7 text-white shadow-xl sm:!p-9">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/70">A gift for you</p>
                  <p className="mt-2 text-3xl font-bold">Make it yours.</p>
                </div>
                <span className="rounded-xl bg-white/15 p-3">
                  <Gift size={25} />
                </span>
              </div>
              <div className="my-12 flex items-center gap-2 font-mono text-lg tracking-[0.18em] text-white/85">
                <span>••••</span>
                <span>••••</span>
                <span>••••</span>
                <span>1234</span>
              </div>
              <div className="flex items-center justify-between border-t border-white/20 pt-5">
                <span className="text-sm text-white/70">A happier kind of checkout</span>
                <LockKeyhole size={18} className="text-white/75" />
              </div>
            </Card>
            <div className="absolute -bottom-5 -right-3 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink shadow-soft dark:bg-[#202e25] dark:text-white">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-mint text-forest">
                <Check size={16} />
              </span>{' '}
              Secure and simple
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="mx-auto mb-10 max-w-xl text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-forest">
            How it works
          </p>
          <h2 className="mt-3 text-3xl font-bold text-ink dark:text-white">
            Three steps. One happy moment.
          </h2>
          <p className="mt-3 text-muted">
            No complicated hoops. Just your gift, your way.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            [
              '01',
              'Enter your code',
              'Type or paste the code from your gift card. We’ll confirm it securely.',
              '123',
            ],
            [
              '02',
              'Review the details',
              'See the available amount and expiry before you decide.',
              '234',
            ],
            [
              '03',
              'Choose where it goes',
              'Send the value to your wallet or deliver it to an email.',
              '345',
            ],
          ].map(([number, title, text, key]) => (
            <Card key={key} className="relative">
              <span className="text-sm font-bold text-forest">{number}</span>
              <h3 className="mt-5 text-lg font-bold text-ink dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
            </Card>
          ))}
        </div>
      </section>
      <section className="bg-white py-14 dark:bg-[#121b16]">
        <div className="mx-auto grid max-w-6xl gap-5 px-5 sm:grid-cols-3">
          {[
            [
              'Protected at every step',
              'Your card code is never saved in your browser.',
              <ShieldCheck key="shield" />,
            ],
            [
              'Your choice, your pace',
              'Review card details before you decide.',
              <Check key="check" />,
            ],
            [
              'Help when you need it',
              'Our help center is here for the tricky bits.',
              <Sparkles key="sparkle" />,
            ],
          ].map(([title, body, icon]) => (
            <div key={String(title)} className="flex gap-4 rounded-xl p-3">
              <span className="text-forest">{icon}</span>
              <div>
                <h3 className="font-semibold text-ink dark:text-white">{title}</h3>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-5 py-16">
        <div className="mb-6 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-forest">
            Good to know
          </p>
          <h2 className="mt-2 text-3xl font-bold text-ink dark:text-white">
            A few quick answers
          </h2>
        </div>
        <Card>
          <Accordion items={faqs} />
          <div className="mt-5 text-center">
            <Link
              to="/help"
              className="text-sm font-semibold text-forest hover:underline"
            >
              Visit the help center <ArrowRight className="inline" size={14} />
            </Link>
          </div>
        </Card>
      </section>
    </>
  )
}
