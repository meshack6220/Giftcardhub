import BetterSqlite3 from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { ServerConfig } from './types.js'
import { hashSecret } from './crypto.js'

export type Database = BetterSqlite3.Database

const schema = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    is_verified INTEGER NOT NULL DEFAULT 0,
    wallet_balance REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS verification_codes (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    sent_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
  CREATE TABLE IF NOT EXISTS gift_cards (
    code_hash TEXT PRIMARY KEY,
    initial_value REAL NOT NULL,
    remaining_value REAL NOT NULL,
    currency TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS redemptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    code_hash TEXT NOT NULL REFERENCES gift_cards(code_hash),
    amount REAL NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL,
    redeemed_at TEXT NOT NULL,
    destination_type TEXT NOT NULL,
    destination_email TEXT
  );
  CREATE INDEX IF NOT EXISTS redemptions_user_date_idx ON redemptions(user_id, redeemed_at DESC);
  CREATE TABLE IF NOT EXISTS idempotency_records (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    idempotency_key TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    response_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, idempotency_key)
  );
  CREATE TABLE IF NOT EXISTS password_resets (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS email_outbox (
    id TEXT PRIMARY KEY,
    recipient TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'redemption_receipt',
    payload_json TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TEXT NOT NULL,
    sent_at TEXT
  );
`

export function openDatabase(
  config: ServerConfig,
  seedDemoCards = config.nodeEnv !== 'production',
): Database {
  const filename =
    config.databasePath === ':memory:' ? ':memory:' : resolve(config.databasePath)
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true })
  const db = new BetterSqlite3(filename)
  db.pragma('journal_mode = WAL')
  db.exec(schema)
  const outboxColumns = db.prepare('PRAGMA table_info(email_outbox)').all() as Array<{
    name: string
  }>
  if (!outboxColumns.some((column) => column.name === 'kind')) {
    db.exec(
      "ALTER TABLE email_outbox ADD COLUMN kind TEXT NOT NULL DEFAULT 'redemption_receipt'",
    )
  }
  const now = new Date().toISOString()
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  db.prepare('DELETE FROM verification_codes WHERE expires_at <= ?').run(now)
  db.prepare('DELETE FROM password_resets WHERE expires_at <= ?').run(now)
  if (seedDemoCards) seedCards(db, config.giftCardPepper)
  return db
}

function seedCards(db: Database, pepper: string): void {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO gift_cards (code_hash, initial_value, remaining_value, currency, expires_at) VALUES (?, ?, ?, ?, ?)',
  )
  const seed = db.transaction(() => {
    insert.run(hashSecret('GIFT2025ABCD1234', pepper), 50, 50, 'USD', '2027-12-31')
    insert.run(hashSecret('REDEEMED12345678', pepper), 25, 0, 'USD', '2027-06-30')
    insert.run(hashSecret('EXPIRED012345678', pepper), 40, 40, 'USD', '2024-01-01')
  })
  seed()
}
