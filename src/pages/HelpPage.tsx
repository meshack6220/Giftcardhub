import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, MessageCircle } from 'lucide-react'
import { Accordion, Button, Card, Input, Toast } from '../components/ui'
import { emailSchema } from '../lib/validation'

const faqs = [
  {
    question: 'Where can I find my gift card code?',
    answer:
      'The code is printed on the back of a physical card or included in the gift delivery email.',
  },
  {
    question: 'Why is my code showing as invalid?',
    answer:
      'Check that you selected the card’s brand and entered the code correctly. Codes can be 8–32 letters or numbers; spaces and dashes are optional.',
  },
  {
    question: 'What does an expired status mean?',
    answer:
      'The card’s expiry date has passed. Contact the original gift card provider if you need more help.',
  },
  {
    question: 'Can I split my gift card across multiple purchases?',
    answer:
      'Your Giftly wallet keeps the remaining amount available for a future purchase.',
  },
]
const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.'),
  email: emailSchema,
  message: z
    .string()
    .trim()
    .min(10, 'Please include a little more detail.')
    .max(2000, 'Message is too long.'),
})
type ContactValues = z.infer<typeof contactSchema>

export function HelpPage() {
  const [sent, setSent] = useState(false)
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', message: '' },
  })
  function sendMessage() {
    setSent(true)
    form.reset()
  }
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <div className="mb-10 text-center">
        <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest">
          <MessageCircle />
        </span>
        <h1 className="text-3xl font-bold text-ink dark:text-white sm:text-4xl">
          How can we help?
        </h1>
        <p className="mt-3 text-muted">Find a quick answer or send our team a message.</p>
      </div>
      <div className="grid gap-8 md:grid-cols-[1fr_.9fr]">
        <Card>
          <h2 className="mb-2 text-xl font-bold text-ink dark:text-white">
            Frequently asked questions
          </h2>
          <Accordion items={faqs} />
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 text-xl font-bold text-ink dark:text-white">
            <Mail size={20} className="text-forest" /> Contact support
          </h2>
          <p className="mb-5 mt-2 text-sm text-muted">
            Tell us what’s going on and we’ll point you in the right direction.
          </p>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(sendMessage)}
            noValidate
          >
            <Input
              label="Your name"
              autoComplete="name"
              {...form.register('name')}
              error={form.formState.errors.name?.message}
            />
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              {...form.register('email')}
              error={form.formState.errors.email?.message}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="contact-message"
                className="block text-sm font-medium text-ink dark:text-gray-100"
              >
                How can we help?
              </label>
              <textarea
                id="contact-message"
                rows={4}
                {...form.register('message')}
                className="w-full rounded-xl border border-line bg-white p-3 text-ink outline-none focus:border-forest focus:ring-2 focus:ring-forest/15 dark:border-gray-700 dark:bg-[#1d2923] dark:text-white"
                aria-invalid={Boolean(form.formState.errors.message)}
              />
              {form.formState.errors.message && (
                <p className="text-sm text-red-600">
                  {form.formState.errors.message.message}
                </p>
              )}
            </div>
            <Button className="w-full">Send message</Button>
            <p className="text-xs text-muted">
              Contact messages are a frontend demo until the support endpoint is
              connected.
            </p>
          </form>
        </Card>
      </div>
      {sent && (
        <Toast
          message="Thanks! Your message is ready for our support team."
          onDismiss={() => setSent(false)}
        />
      )}
    </div>
  )
}
