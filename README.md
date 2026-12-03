# Giftly

A responsive gift card redemption app with a React 18/Vite frontend and an Express/SQLite API. MSW is available for frontend-only development; the API supports email verification, password reset, HttpOnly sessions, gift card validation/redemption, and account history.

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10+

## Setup

```sh
npm install
copy .env.example .env
```

Open two terminals. Run `npm run api:dev` in one and `npm run dev` in the other, then open the Vite URL (normally `http://localhost:5173`). The example environment connects the frontend to the API. Set `VITE_USE_MOCKS=true` to work against the browser mock instead. Users must create an account and verify their email before checking a balance, redeeming a card, or viewing the account dashboard.

## Scripts

| Command                                  | Purpose                                              |
| ---------------------------------------- | ---------------------------------------------------- |
| `npm run dev`                            | Start the Vite development server                    |
| `npm run api:dev`                        | Start the Express API with watch mode                |
| `npm run api:start`                      | Start the compiled Express API after `npm run build` |
| `npm run api:import-cards -- <csv-file>` | Import cards from a private CSV file                 |
| `npm run typecheck`                      | Type-check frontend and backend                      |
| `npm run build`                          | Type-check and build the frontend and production API |
| `npm run preview`                        | Preview the production build                         |
| `npm run lint`                           | Run ESLint                                           |
| `npm run format`                         | Format project files with Prettier                   |
| `npm run format:check`                   | Check formatting                                     |
| `npm test`                               | Run frontend and backend test suites                 |
| `npm run test:server`                    | Run backend API integration tests                    |
| `npm run test:watch`                     | Run Vitest in watch mode                             |
| `npm run test:e2e`                       | Run the Playwright happy-path test                   |

Install the Playwright browser once before running e2e tests:

```sh
npx playwright install chromium
```

## Environment variables

Copy `.env.example` to `.env` and set:

| Variable                                                                           | Description                                                                                                    |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL`                                                                     | API origin/base path. The default example uses `http://localhost:8080`.                                        |
| `VITE_USE_MOCKS`                                                                   | `true` enables MSW; `false` uses the real API (default in `.env.example`).                                     |
| `PORT`                                                                             | API listen port (default `8080`).                                                                              |
| `TRUST_PROXY_HOPS`                                                                 | Trusted reverse-proxy hop count for IP rate limits (default `0`). Configure to match your deployment topology. |
| `FRONTEND_URL`                                                                     | Exact allowed browser origin for CORS/CSRF checks.                                                             |
| `DATABASE_PATH`                                                                    | SQLite database location; keep the file private and backed up.                                                 |
| `SESSION_SECRET`                                                                   | Secret used to hash opaque session and verification tokens.                                                    |
| `GIFT_CARD_PEPPER`                                                                 | Separate secret used to hash card codes for lookup.                                                            |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | SMTP transport for verification, password reset, and receipt emails.                                           |
| `PASSWORD_RESET_URL`                                                               | Frontend reset-password URL used in reset emails.                                                              |

In API development mode, the server seeds test-only cards for the selectable brands. Examples include `GIFT2025ABCD1234` (Steam Wallet, USD 50), `AMAZONDEMO0001` (Amazon, USD 30), `GOOGLEPLAY0001` (Google Play, USD 20), and `RAZERGOLD0001` (Razer Gold, USD 25). It also seeds redeemed and expired examples. These are not real gift card codes; other codes are invalid unless imported. Without SMTP configured, verification and reset messages are previewed in the API terminal; use the six-digit verification code printed there. In MSW mode, the verification code is `123456`; the pre-verified demo account is `alex@example.com` with any password of at least 8 characters.

Other development-only examples: `APPLEGIFT0001` (Apple), `PLAYSTATION0001` (PlayStation), `XBOXGIFT0001` (Xbox), `ROBLOXGIFT0001` (Roblox), `NETFLIXGIFT01` (Netflix), `SPOTIFYGIFT01` (Spotify), `NINTENDOGIFT01` (Nintendo eShop), `WALMARTGIFT01` (Walmart), and `OTHERGIFT0001` (Other).

### Gift card inventory

Production mode does not seed demo cards. After building, import real card inventory from a private CSV with columns `code,brandId,value,currency,expiresAt` (date format `YYYY-MM-DD`):

```sh
npm run api:import-cards:built -- ./private-cards.csv
```

Supported `brandId` values are `amazon`, `steam`, `google-play`, `razer-gold`, `apple`, `playstation`, `xbox`, `roblox`, `netflix`, `spotify`, `nintendo-eshop`, `walmart`, and `other`. Codes may contain 8–32 letters or numbers; spaces and dashes are ignored. Card codes are HMAC-hashed before storage; the importer never prints card values or codes. Protect and remove the source CSV after import.

The brand picker is a catalog only; it does not connect to Amazon, Steam, Google, or other brand systems. A user can redeem a card only when its valid code and brand have been added to Giftly's inventory.

### Backend deployment notes

- Production startup requires unique `SESSION_SECRET` and `GIFT_CARD_PEPPER` values of at least 32 characters, HTTPS frontend URLs, and configured SMTP.
- SQLite is suitable for a single API instance on persistent storage. For multiple instances, use a shared database and distributed rate-limit store; the included IP limiter is process-local.
- Configure HTTPS, backups, SMTP deliverability, monitoring, and operational alerting before launch. The app does not expose a public card-creation API.
- The CAPTCHA UI remains a placeholder; wire a provider’s server-side verification before production if CAPTCHA is required.

## Project structure

```text
src/
  api/                 Typed Axios client and API functions
  components/          Shared layout and accessible UI primitives
  features/
    account/           Wallet and redemption history
    auth/              Login, registration, and password reset
    balance/           Balance lookup
    redeem/            Multi-step redemption flow and tests
  lib/                 Formatting, validation, and i18n setup
  locales/             English and Spanish navigation resources
  mocks/               MSW browser handlers and test server
  pages/               Landing, help, legal, and not-found pages
  test/                Vitest setup
  index.css            Tailwind layers and global styles
docs/API.md            Backend API contract
e2e/                   Playwright browser tests
server/
  app.ts               Express routes and middleware
  database.ts          SQLite schema, session/card storage, dev fixtures
  mail.ts              SMTP delivery
  import-cards.ts      Private CSV card inventory importer
```

## API operation

The server implementation lives in `server/`; route payloads and responses are described in [docs/API.md](./docs/API.md). Start the frontend and API in separate terminals after setup:

```sh
npm run api:dev
npm run dev
```

Set `VITE_USE_MOCKS=true` for a frontend-only demo, or `false` to use the API. In development without SMTP, verification codes and password-reset links are previewed in the API terminal. Production requires HTTPS URLs, unique secrets, and SMTP configuration. Use SQLite on persistent storage for a single API instance; use a shared database and distributed rate limiting when scaling horizontally.

Gift card codes are held in component memory, never written to browser storage or logs, and masked after successful validation. The MSW handlers are development/demo fixtures, not a production security boundary.
