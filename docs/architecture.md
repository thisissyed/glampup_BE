# Glamup With Rumsha — Backend Architecture

**Version:** 1.0  
**Status:** MVP implementation baseline  
**Backend runtime:** Node.js + TypeScript  
**HTTP framework:** Express 5  
**Database:** Neon PostgreSQL  
**Database driver:** `pg` (node-postgres)  
**API style:** JSON REST API under `/api/v1`

## 1. Product boundary

Glamup With Rumsha is an independent makeup-artist business. The artist travels to the customer's chosen location. The business has no studio in the MVP.

The backend provides:

- Public service catalogue and published portfolio.
- Guest booking requests.
- Artist-side booking review, quotation, approval and rejection.
- Mandatory advance-payment workflow.
- Manual payment verification for the UPI-first launch.
- Artist-managed availability.
- Customer and booking history for the artist.
- Verified customer access to their own booking details, if customer-facing tracking is enabled.
- Portfolio media metadata and upload integration with external object storage.

The backend does not provide:

- Customer registration/password accounts.
- Multi-artist scheduling or staff accounts.
- Studio appointments.
- Automated payment-gateway settlement in the first release.
- A separate media-assets database table.
- A separate admin-users, roles, or business-members table.

## 2. System context

```text
Next.js web application
  ├── Public website
  └── Artist dashboard
          |
          | HTTPS / JSON
          v
Node.js + TypeScript + Express API
  ├── Route handlers
  ├── Authentication and authorization middleware
  ├── Request validation
  ├── Booking / quotation / payment services
  ├── Availability and scheduling services
  ├── Media upload adapter
  └── PostgreSQL repositories
          |
          +------ Neon PostgreSQL
          |
          +------ Object storage / media CDN
          |
          +------ OTP delivery provider
          |
          +------ Optional payment gateway (later)
```

The browser never connects directly to Neon. The Neon connection string and storage credentials exist only in the Node.js server environment.

## 3. Runtime and project structure

Use Node.js 22 LTS or a later supported LTS release in production. Use TypeScript with strict type checking.

```text
backend/
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   ├── env.ts
│   │   └── database.ts
│   ├── routes/
│   │   └── v1/
│   │       ├── index.ts
│   │       ├── public.routes.ts
│   │       ├── booking.routes.ts
│   │       ├── customer.routes.ts
│   │       ├── auth.routes.ts
│   │       ├── admin-booking.routes.ts
│   │       ├── admin-service.routes.ts
│   │       ├── admin-availability.routes.ts
│   │       ├── admin-payment.routes.ts
│   │       ├── admin-content.routes.ts
│   │       └── admin-settings.routes.ts
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── validators/
│   ├── middleware/
│   ├── jobs/
│   ├── integrations/
│   │   ├── storage/
│   │   └── otp/
│   ├── utils/
│   └── types/
├── migrations/
├── tests/
├── package.json
├── tsconfig.json
└── .env.example
```

### Layer responsibilities

| Layer       | Responsibility                                                     | Must not do                                 |
| ----------- | ------------------------------------------------------------------ | ------------------------------------------- |
| Route       | Bind HTTP method/path to middleware and controller                 | Contain SQL or business calculations        |
| Middleware  | Authentication, authorization, validation, rate limits             | Perform booking state transitions           |
| Controller  | Parse validated request, call service, map result to HTTP response | Contain multi-step business logic           |
| Service     | Enforce business rules and coordinate transactions                 | Return database driver objects directly     |
| Repository  | Execute parameterized SQL and map rows                             | Decide whether a booking should be approved |
| Integration | Communicate with OTP, storage, or payment provider                 | Bypass service-layer authorization          |
| Job         | Run quote expiry and scheduled maintenance                         | Depend on a browser session                 |

## 4. Database connection and transaction policy

- Use one `pg.Pool` instance per Node.js process.
- Set pool size to a deployment-appropriate limit compatible with Neon connection limits.
- Use parameterized SQL for every query.
- Use `pool.connect()` for transactions; issue `BEGIN`, execute all transaction queries on the same client, then `COMMIT` or `ROLLBACK`.
- Always release a checked-out client in `finally`.
- Do not use a transaction across multiple HTTP requests.
- Do not expose raw SQL errors, database URLs, or stack traces to clients.
- Store timestamps as `timestamptz`; display them using the business timezone `Asia/Kolkata`.

## 5. Authentication and authorization

There are two separate access surfaces.

### Artist dashboard

- The dashboard is private.
- Protect it with server-side authentication before production.
- MVP may use one owner login configured through a secure authentication implementation; no user/role tables are required in the nine-table business schema.
- Use secure, HTTP-only, `Secure`, `SameSite` cookies for browser sessions.
- Verify authorization on every `/admin` endpoint in the API. Hiding dashboard links is not authorization.
- Do not accept an `isAdmin` flag, business ID, or role supplied by the browser as proof of authorization.

### Customer access

- Customers can submit booking requests without creating an account.
- Customer booking history must not be returned based only on a phone number or email address.
- Require OTP or an equivalent verified challenge before returning a customer's private booking details.
- OTP verification must be rate-limited, short-lived, single-use, and stored/validated securely.
- Do not expose customer records or internal notes through public endpoints.

## 6. Booking and payment lifecycle

```text
Guest submits request
        |
        v
     requested
        |
        | Artist reviews and creates quotation
        v
  awaiting_advance
        |
        | Customer submits payment claim
        v
 payment_verification
        |
        | Artist independently verifies receipt
        v
    confirmed
```

Alternative terminal paths:

- `requested` → `rejected`
- `requested` → `cancelled`
- `awaiting_advance` → `expired` when the active quotation deadline passes without a verified advance
- Any eligible non-terminal state → `cancelled` under the cancellation policy
- `confirmed` → `completed` after service delivery

The database booking status and payment status are separate fields. The service layer updates them consistently in one transaction when an operation affects both.

A booking is not confirmed when a customer uploads a screenshot or presses “I paid”. It is confirmed only after the artist independently verifies that the advance was received.

## 7. Booking slot protection

- A booking in `requested` does not reserve the calendar.
- A booking moves into the reserved set when the artist issues a quotation and changes it to `awaiting_advance`.
- `awaiting_advance`, `payment_verification`, and `confirmed` bookings reserve their complete calculated interval.
- The database exclusion constraint is the final protection against overlapping active reservations.
- The backend checks that the requested interval is fully covered by an `available` availability slot and does not overlap an `unavailable` slot.
- Availability edits and booking creation/quotation issuance must be transaction-safe. Lock the relevant availability row(s) or use an equivalent serializable/locking strategy; catch exclusion violations and return `409 SLOT_CONFLICT`.
- If an unpaid quote expires, the expiry job changes its booking status to `expired`, which releases the reserved interval from the active-status exclusion constraint.

## 8. Media storage

PostgreSQL stores media metadata only in `content_items`. The binary image/video file is stored in external object storage and delivered through a CDN/public URL.

- `content_items.public_url` stores the public delivery URL.
- `content_items.thumbnail_url` stores an optional video thumbnail or image preview URL.
- `mime_type` identifies image or video content.
- `file_size_bytes`, dimensions, and video duration are metadata.
- The API must not stream multi-gigabyte media through the Node.js application server.
- Use direct-to-storage uploads through short-lived signed upload URLs or a provider-supported resumable/multipart upload flow.
- Validate file type and maximum size on both the API and storage policy.
- Do not publish portfolio content unless `consent_given = true`.
- The storage provider is an adapter decision and must be configured by environment variables; it is not a PostgreSQL dependency.

## 9. Background jobs

Required MVP job:

- Quote expiry worker runs at least once per minute.
- It selects `awaiting_advance` bookings whose current quotation deadline is in the past and whose advance has not been verified.
- It locks selected booking rows, rechecks the current quotation and payment state, marks eligible bookings `expired`, and commits.
- It must be safe to run more than once. Re-running it must not alter already expired, confirmed, rejected, cancelled, or completed bookings.

Optional later jobs:

- OTP cleanup.
- Payment verification reminders.
- Media cleanup for abandoned uploads.

## 10. Environment variables

```dotenv
NODE_ENV=development
PORT=4000
API_BASE_URL=http://localhost:4000
FRONTEND_URL=http://localhost:3000
DATABASE_URL=
SESSION_SECRET=
OWNER_LOGIN_SECRET=
OTP_PROVIDER=
OTP_API_KEY=
STORAGE_PROVIDER=
STORAGE_BUCKET=
STORAGE_ENDPOINT=
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=
STORAGE_PUBLIC_BASE_URL=
```

Secrets must not be committed. `.env.example` contains empty placeholders only. Production secrets belong in the hosting provider's secret manager.

## 11. Operational requirements

- HTTPS in production.
- CORS allows only configured frontend origins.
- JSON body-size limit for ordinary API requests; upload bytes go directly to storage.
- Helmet security headers.
- Rate limits on booking submission, OTP send/verify, login, and payment-claim submission.
- Structured logs with request ID; do not log OTPs, session cookies, payment proof contents, or full customer addresses unnecessarily.
- Health endpoint reports API and database connectivity without disclosing credentials.
- Graceful shutdown closes the HTTP server and PostgreSQL pool.
- Automated database backups and a tested restore procedure are required before launch.

## 12. Architecture acceptance criteria

1. No browser code imports `pg` or reads `DATABASE_URL`.
2. No Supabase SDK, Supabase Auth, or Supabase Storage is required by the backend.
3. Every admin route has server-side authentication and authorization middleware.
4. Guest booking works without customer registration.
5. A phone number alone cannot retrieve customer booking history.
6. Issuing a quotation and reserving its time interval happen in one database transaction.
7. Payment claim submission never confirms a booking.
8. Only verified advance payment can transition a booking to `confirmed`.
9. Concurrent overlapping active bookings cannot both commit.
10. Media bytes are stored outside PostgreSQL.
