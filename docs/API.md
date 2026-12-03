# Giftly API contract

The frontend uses `VITE_API_URL` as the Axios base URL and sends JSON with credentials enabled. All routes below are relative to that base URL. Authentication uses server-managed `HttpOnly` cookies; do not return access tokens for JavaScript storage. Gift card balance lookup, redemption, and account routes require a verified account.

## Conventions

- `Content-Type: application/json`
- Cookie-authenticated calls should use credentialed CORS.
- Mutating redemption requests include an `Idempotency-Key` header. The server should return the original result for a repeated key.
- Gift card codes must be normalized by the client and validated again by the server.
- Error responses use this shape:

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many attempts. Please wait before trying again.",
    "retryAfter": 30
  }
}
```

`retryAfter` is optional and is measured in seconds. Use appropriate HTTP statuses (for example 400/404 for invalid input, 409 for redeemed/expired cards, 429 for rate limits, and 5xx for server errors). Never include the submitted gift card code in error messages or logs.

## Gift cards

### `POST /api/giftcards/validate`

Request (codes accept 8–32 letters or numbers; spaces and dashes are ignored):

```json
{ "code": "GIFT-2025-ABCD-1234", "brandId": "steam" }
```

Response (`200`):

```json
{
  "status": "valid",
  "value": 50,
  "currency": "USD",
  "expiresAt": "2027-12-31",
  "brandId": "steam"
}
```

`brandId` must match the imported card. Supported IDs are `amazon`, `steam`, `google-play`, `razer-gold`, `apple`, `playstation`, `xbox`, `roblox`, `netflix`, `spotify`, `nintendo-eshop`, `walmart`, and `other`. A mismatched brand returns `status: "invalid"`. `status` can also be `redeemed` or `expired`.

### `POST /api/giftcards/redeem`

Request:

```json
{
  "code": "GIFT-2025-ABCD-1234",
  "brandId": "steam",
  "destination": { "type": "wallet" }
}
```

or:

```json
{
  "code": "GIFT-2025-ABCD-1234",
  "brandId": "steam",
  "destination": { "type": "email", "email": "recipient@example.com" }
}
```

Headers: `Idempotency-Key: <unique-request-key>`.

Response (`200`):

```json
{
  "redemptionId": "RDM-10482",
  "brandId": "steam",
  "amount": 50,
  "currency": "USD",
  "newBalance": 175,
  "redeemedAt": "2026-12-03T12:36:21.000Z"
}
```

`newBalance` is the wallet balance after the request; when the destination is email, it may remain unchanged.

### `POST /api/giftcards/balance`

Request:

```json
{ "code": "GIFT-2025-ABCD-1234", "brandId": "steam" }
```

Response (`200`):

```json
{
  "value": 50,
  "currency": "USD",
  "expiresAt": "2027-12-31",
  "status": "valid",
  "brandId": "steam"
}
```

The balance response uses the same status values as validation and does not redeem or mutate the card.

## Authentication

### `POST /api/auth/login`

Request: `{ "email": "alex@example.com", "password": "..." }`

Response (`200`) sets an `HttpOnly` authentication cookie and returns:

```json
{
  "id": "user-123",
  "email": "alex@example.com",
  "name": "Alex Morgan",
  "walletBalance": 125,
  "isVerified": true
}
```

An unverified account must not receive an authenticated session. Return a standard `403` error with code `EMAIL_NOT_VERIFIED`.

### `POST /api/auth/register`

Request: `{ "name": "Alex Morgan", "email": "alex@example.com", "password": "..." }`

Response (`201`) starts email verification and does not authenticate the user:

```json
{
  "id": "user-123",
  "email": "alex@example.com",
  "name": "Alex Morgan",
  "verificationRequired": true
}
```

### `POST /api/auth/verify-email`

Request: `{ "email": "alex@example.com", "code": "123456" }`

The code is a six-digit, short-lived, single-use email verification code. On success, mark the account verified, set the `HttpOnly` authentication cookie, and return the user shape above. Invalid or expired codes return the standard error shape with code `INVALID_VERIFICATION_CODE`.

### `POST /api/auth/resend-verification`

Request: `{ "email": "alex@example.com" }`

Resend a code subject to rate limits. Return a generic `2xx` response so account existence is not disclosed.

### `POST /api/auth/logout`

No request body. Invalidates the session and expires the authentication cookie. The frontend expects a successful `2xx` response.

### `POST /api/auth/forgot-password`

Request: `{ "email": "alex@example.com" }`

Response: `2xx` with a generic success result. Do not reveal whether the email is registered.

### `POST /api/auth/reset-password`

Request: `{ "token": "<single-use-reset-token>", "newPassword": "..." }`

Consumes an unexpired reset token, updates the password hash, and revokes existing sessions. Invalid or expired tokens return the standard error shape with code `INVALID_RESET_TOKEN`.

## Account

### `GET /api/me`

Requires the authentication cookie. Response:

```json
{
  "id": "user-123",
  "email": "alex@example.com",
  "name": "Alex Morgan",
  "walletBalance": 125,
  "isVerified": true
}
```

### `GET /api/redemptions?page=1&limit=10&status=completed`

Requires the authentication cookie. `status` is optional and can be `completed`, `pending`, or `failed`.

Response:

```json
{
  "items": [
    {
      "id": "RDM-10482",
      "brandId": "steam",
      "amount": 50,
      "currency": "USD",
      "status": "completed",
      "redeemedAt": "2026-12-03T12:36:21.000Z",
      "destination": "Wallet"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1
}
```

## Server operations

- `GET /api/health` returns `{ "status": "ok" }`.
- Cards are stored by HMAC digest, not by plaintext code. Production inventory is imported out-of-band with `npm run api:import-cards:built -- <csv-file>` after building; the CSV columns are `code,brandId,value,currency,expiresAt`. `brandId` defaults to `other` when omitted.
- The selectable brand catalog does not connect to brand-owned redemption systems or create inventory. Only valid card codes imported for the selected brand can be redeemed.
- Verification resend, password reset, and redemption receipt emails are written to a SQLite outbox and retried after temporary SMTP failures.
- Local development seeds three sample cards and previews verification/reset email content in the API terminal when SMTP is not configured. This behavior is disabled in production.
- The default IP rate limiter is process-local. Use a shared store if deploying multiple API instances.
