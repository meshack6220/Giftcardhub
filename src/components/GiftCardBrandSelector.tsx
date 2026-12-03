import { GIFT_CARD_BRANDS } from '../lib/giftCardBrands'

export function GiftCardBrandSelector({
  value,
  onChange,
  error,
}: {
  value: string
  onChange: (brandId: string) => void
  error?: string
}) {
  return (
    <fieldset
      className="space-y-3"
      aria-describedby={error ? 'gift-card-brand-error' : undefined}
    >
      <legend className="text-sm font-semibold text-ink dark:text-white">
        Select your gift card brand
      </legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {GIFT_CARD_BRANDS.map((brand) => (
          <label
            key={brand.id}
            className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
              value === brand.id
                ? 'border-forest bg-mint dark:bg-[#20382b]'
                : 'border-line bg-white hover:bg-cream dark:border-gray-700 dark:bg-[#1d2923]'
            }`}
          >
            <input
              type="radio"
              name="gift-card-brand"
              value={brand.id}
              checked={value === brand.id}
              required
              aria-invalid={Boolean(error)}
              onChange={() => onChange(brand.id)}
              className="mt-1 accent-forest"
            />
            <span>
              <span className="block font-semibold text-ink dark:text-white">
                {brand.name}
              </span>
              <span className="mt-0.5 block text-xs text-muted">{brand.category}</span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id="gift-card-brand-error" role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <p className="text-sm text-muted">
        Choose the brand printed on your card. Its code must be in our inventory.
      </p>
    </fieldset>
  )
}
