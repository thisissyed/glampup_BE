# Glamup With Rumsha — Backend Coding Agent Contract

**Version:** 1.0  
**Applies to:** AI coding agents and human backend contributors  
**Backend:** Node.js + TypeScript + Express 5 + Neon PostgreSQL

This document is a binding implementation contract. It replaces generic instructions such as “build a scalable backend” with concrete constraints and completion criteria.

## 1. Product facts that must not be changed

- Product name: Glamup With Rumsha.
- Business model: one independent makeup artist travels to customer locations.
- No studio booking in MVP.
- One seeded business record.
- Database: Neon PostgreSQL.
- Backend runtime: Node.js + TypeScript.
- HTTP framework: Express 5.
- Database driver: `pg`.
- API prefix: `/api/v1`.
- Nine business tables only: `businesses`, `business_settings`, `services`, `customers`, `availability_slots`, `bookings`, `quotation_revisions`, `payments`, `content_items`.
- No Supabase SDK, Supabase Auth, Supabase Storage or Supabase database dependency.
- Customers book as guests.
- Advance payment is mandatory for confirmation.
- Artist independently verifies payment.
- Quotation revisions are immutable.
- Each quotation has its own payment deadline.
- Media bytes are external; PostgreSQL stores metadata and URLs.

## 2. Required implementation conventions

1. TypeScript `strict: true`.
2. ES modules.
3. One PostgreSQL pool created at application startup.
4. Parameterized SQL only.
5. All multi-step state changes run in a transaction.
6. Routes contain no SQL.
7. Controllers contain no business rules.
8. Services own business rules.
9. Repositories own SQL.
10. Zod schemas (or one consistently applied validation library) validate every request body, path parameter and query parameter.
11. Central error middleware maps known errors to the documented JSON error shape.
12. No secrets in source control.
13. No database connection in browser/frontend code.
14. No silent schema changes outside versioned migrations.

## 3. Required dependencies

Runtime:

- `express`
- `pg`
- `zod`
- `helmet`
- `cors`
- `cookie-parser`
- `express-rate-limit`
- `pino`
- `pino-http`
- `dotenv` for local development only, or deployment-native environment injection

Development:

- `typescript`
- `tsx`
- `@types/node`
- `@types/express`
- `@types/pg`
- `@types/cors`
- `@types/cookie-parser`
- `vitest`
- `supertest`
- `eslint`
- `prettier`

Do not add an ORM solely for convenience. Use `pg` repositories unless the project owner explicitly approves a different data-access approach.

## 4. Required directory structure

```text
backend/
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/env.ts
│   ├── config/database.ts
│   ├── routes/v1/
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── validators/
│   ├── middleware/
│   ├── jobs/
│   ├── integrations/otp/
│   ├── integrations/storage/
│   ├── utils/
│   └── types/
├── migrations/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── api/
├── package.json
├── tsconfig.json
└── .env.example
```

## 5. Required scripts

`package.json` must expose:

- `dev`: run TypeScript server with reload.
- `build`: compile TypeScript to `dist`.
- `start`: run compiled server.
- `typecheck`: run `tsc --noEmit`.
- `lint`: run ESLint.
- `test`: run Vitest.
- `test:integration`: run database integration tests against a dedicated test database.
- `migrate`: run ordered SQL migrations.

## 6. Environment contract

Required:

- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- `FRONTEND_URL`
- `SESSION_SECRET`

Integration-specific:

- `OTP_PROVIDER`
- `OTP_API_KEY`
- `STORAGE_PROVIDER`
- `STORAGE_BUCKET`
- `STORAGE_ENDPOINT`
- `STORAGE_ACCESS_KEY_ID`
- `STORAGE_SECRET_ACCESS_KEY`
- `STORAGE_PUBLIC_BASE_URL`

Validate required variables at process startup. Fail fast with a clear variable name, but never print its value.

## 7. Implementation order

### Phase 1 — Foundation

Deliver:

- Node/TypeScript/Express app.
- Environment validation.
- PostgreSQL pool and health check.
- Central error handler.
- Request ID and structured logging.
- CORS, Helmet, JSON size limit and rate-limit middleware.
- Migration runner.
- `/api/v1/health`.

Acceptance:

- Server starts with valid environment.
- Server fails at startup if `DATABASE_URL` is missing/invalid.
- Health endpoint reports API status and database reachability.
- No secrets appear in logs.

### Phase 2 — Public catalogue and availability

Deliver:

- Public business endpoint.
- Public active services endpoint.
- Public published portfolio endpoint.
- Public availability endpoint.
- Repository tests and API tests.

Acceptance:

- Inactive services never appear publicly.
- Unpublished or non-consented content never appears publicly.
- Private availability notes never appear publicly.

### Phase 3 — Guest booking

Deliver:

- Phone normalization.
- Customer find/create repository method.
- Booking request validation and service.
- Booking creation transaction.
- Booking access token or equivalent secure reference mechanism.
- Public booking response.

Acceptance:

- Booking can be submitted without an account.
- Customer and booking rows are created atomically.
- Duplicate request handling is tested.
- Booking begins as `requested`.
- Service snapshots are saved.
- Public response does not expose customer internal notes.

### Phase 4 — Artist authentication and booking management

Deliver:

- Secure owner authentication.
- HTTP-only session cookie.
- `requireAdmin` middleware.
- Admin booking list/detail.
- Reject request endpoint.
- Complete/cancel endpoint where allowed.

Acceptance:

- Every admin route rejects unauthenticated requests.
- Client-supplied admin flags do not grant access.
- Invalid state transitions return `409 INVALID_STATE_TRANSITION`.

### Phase 5 — Quotation and reservation

Deliver:

- Quote validation.
- Availability containment and unavailable overlap checks.
- Transactional quote issuance.
- Immutable quotation revision insert.
- Booking current-quote snapshot update.
- Exclusion-constraint conflict mapping.

Acceptance:

- Quote deadline is individually supplied by artist.
- Deadline must be in future.
- Advance is positive and no greater than total.
- Balance equals total minus advance.
- Booking becomes `awaiting_advance`.
- Quote and reservation either both commit or both roll back.
- Two concurrent overlapping quotes cannot both commit.

### Phase 6 — Payment claim and verification

Deliver:

- Customer booking access verification.
- Payment claim endpoint.
- Admin payment queue.
- Verify and reject payment endpoints.
- Atomic payment/booking state changes.

Acceptance:

- Customer claim moves booking to `payment_verification`.
- Claim does not confirm booking.
- Only artist verification of sufficient advance confirms booking.
- Verification updates payment and booking in one transaction.
- Payment quotation revision belongs to the same booking.

### Phase 7 — Expiry worker

Deliver:

- Worker that checks expired `awaiting_advance` quotations at least once per minute.
- Row locking and idempotent updates.
- Worker logging and tests.

Acceptance:

- Expired unpaid quote becomes `expired`.
- Its reserved range is released.
- `payment_verification` claims submitted before deadline are not silently expired.
- Re-running worker does not modify terminal bookings.

### Phase 8 — Availability, settings and media

Deliver:

- Admin availability CRUD.
- Business settings read/update.
- Storage upload-intent adapter.
- Content metadata CRUD and publish/unpublish.
- Consent validation.

Acceptance:

- Availability edits cannot invalidate active bookings.
- Large media uploads do not pass through the Node API.
- Public content requires publication and consent.

## 8. Required API response shape

Success:

```json
{
  "data": {},
  "meta": {}
}
```

Error:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid fields.",
    "details": []
  },
  "requestId": "..."
}
```

Do not return stack traces or raw PostgreSQL errors.

## 9. Required tests

At minimum:

- Valid and invalid phone normalization.
- Guest booking creates/reuses customer correctly.
- Cross-business customer/service references are rejected by database.
- Inactive service cannot be booked.
- Past event time is rejected.
- Request is not automatically confirmed.
- Quote amount/deadline validation.
- Quote revision cannot be updated/deleted.
- Quote issuance and booking update roll back together.
- Two concurrent overlapping active bookings: one succeeds, one receives conflict.
- Payment claim does not confirm booking.
- Insufficient verified advance does not confirm booking.
- Sufficient verified advance confirms booking atomically.
- Payment revision must belong to same booking.
- Expiry worker is idempotent.
- Customer history requires OTP/equivalent verification.
- Admin endpoints reject unauthenticated requests.
- Non-consented content is not publicly visible.

## 10. Agent reporting format

At the end of each implementation task, report:

1. Files created/modified.
2. Exact behavior implemented.
3. Database migration added, if any.
4. Tests run with command and pass/fail counts.
5. Known limitations.
6. Any unresolved schema mismatch.

Do not claim a feature is complete if its tests were not run. Do not change the architecture, table list, state names, or payment policy without presenting the proposed change and receiving approval.
