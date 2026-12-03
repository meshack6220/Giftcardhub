import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import { z } from 'zod'
import { loadConfig } from './config.js'
import { openDatabase } from './database.js'
import { hashSecret } from './crypto.js'
import { GIFT_CARD_BRAND_IDS } from './giftCardBrands.js'

const rowSchema = z.object({
  code: z.string().trim(),
  brandId: z.enum(GIFT_CARD_BRAND_IDS).default('other'),
  value: z.coerce.number().finite().positive().max(100_000),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/),
  expiresAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
})

const filename = process.argv[2]
if (!filename) {
  console.error('Usage: npm run api:import-cards -- <csv-file>')
  process.exitCode = 1
} else {
  const config = loadConfig()
  const db = openDatabase(config, false)
  try {
    const records = parse(readFileSync(filename), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as unknown[]
    const cards = records.map((record) => {
      const parsed = rowSchema.safeParse(record)
      if (!parsed.success) throw new Error('CSV contains an invalid gift card row.')
      const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (!/^[A-Z0-9]{8,32}$/.test(code)) {
        throw new Error('CSV contains an invalid gift card row.')
      }
      const expiry = new Date(`${parsed.data.expiresAt}T00:00:00.000Z`)
      if (
        Number.isNaN(expiry.getTime()) ||
        expiry.toISOString().slice(0, 10) !== parsed.data.expiresAt
      ) {
        throw new Error('CSV contains an invalid gift card row.')
      }
      return {
        codeHash: hashSecret(code, config.giftCardPepper),
        value: parsed.data.value,
        currency: parsed.data.currency,
        expiresAt: parsed.data.expiresAt,
        brandId: parsed.data.brandId,
      }
    })

    const insert = db.prepare(
      `INSERT INTO gift_cards (code_hash, initial_value, remaining_value, currency, expires_at, brand_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    const importCards = db.transaction(() => {
      for (const card of cards) {
        insert.run(
          card.codeHash,
          card.value,
          card.value,
          card.currency,
          card.expiresAt,
          card.brandId,
        )
      }
    })
    importCards()
    console.info(`Imported ${cards.length} gift cards.`)
  } catch {
    console.error(
      'Gift card import failed. Check the CSV format and remove duplicate codes.',
    )
    process.exitCode = 1
  } finally {
    db.close()
  }
}
