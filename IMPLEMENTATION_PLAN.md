# Glamup With Rumsha — Backend Implementation Plan

**Version:** 1.0  
**Stack:** Node.js 22 LTS, TypeScript (`strict: true`, ES Modules), Express 5, Neon PostgreSQL (`pg` driver), Vitest, Supertest, Zod.  
**Reference Docs:** Located in `docs/` (`agent.md`, `architecture.md`, `backend-api-structure.md`, `brd.md`, `frd.md`, `rules.md`, `schema.md`, `user-flow.md`).

---

## 1. System Context & Product Invariants

**Glamup With Rumsha** is an on-location beauty & makeup service platform operated by a single independent makeup artist (Rumsha). The backend serves as the REST API (`/api/v1`) powering the public web presence and the private artist dashboard.

### Non-Negotiable Contract Constraints
1. **Single Seeded Business:** Exactly one business record (`00000000-0000-0000-0000-000000000001`). No multi-tenant or multi-artist logic.
2. **Travel Only:** The artist travels to customer locations. No studio booking options exist in the MVP.
3. **Pure `pg` Driver (No ORMs):** Single `pg.Pool` per process. Parameterized SQL exclusively in repository classes. No Prisma, TypeORM, or Sequelize.
4. **Strict Nine-Table Schema:**
   - `businesses`
   - `business_settings`
   - `services`
   - `customers`
   - `availability_slots`
   - `bookings`
   - `quotation_revisions`
   - `payments`
   - `content_items`
5. **Zero Supabase Dependency:** No Supabase SDK, Auth, or Storage packages.
6. **Guest Bookings:** Customers book without accounts. Private booking tracking is protected via phone OTP verification or high-entropy single-use access tokens.
7. **Mandatory Advance & Manual Verification:** A customer payment claim (`payment_verification`) **never** confirms a booking. Confirmation strictly requires independent artist verification in their UPI/bank statement.
8. **Calendar Slot Protection:** Quotation issuance atomically reserves the booking interval (`reserved_range` `tstzrange`). A PostgreSQL `btree_gist` exclusion constraint prevents active booking overlaps.
9. **External Object Storage:** Large image/video binaries are uploaded directly to S3/Cloudflare R2 via presigned URLs. PostgreSQL stores only URLs and metadata in `content_items`.

---

## 2. Layered Architecture

```text
[ Client Applications: Next.js Public Web & Artist Dashboard ]
                            │
                            │ HTTPS / JSON (Prefix: /api/v1)
                            ▼
+-------------------------------------------------------------------+
| Express 5 API Application                                         |
|                                                                   |
| [ Global Middlewares ]                                            |
|   - Helmet, CORS, Express JSON, CookieParser, Rate Limiter       |
|   - Pino HTTP Logger with RequestId correlation                   |
|                                                                   |
| [ Route Layer (/api/v1) ]                                         |
|   - /public/*, /bookings/*, /auth/*, /customer/*, /admin/*        |
|                                                                   |
| [ Auth & Validation Middleware ]                                  |
|   - requireAdmin (HTTP-only secure session cookies)               |
|   - requireCustomerSession (OTP session challenge validation)     |
|   - validateRequest(ZodSchema)                                    |
|                                                                   |
| [ Controllers ]                                                   |
|   - Unpack input, call service, map standard response envelopes   |
|                                                                   |
| [ Service Layer (Domain & Business Rules) ]                       |
|   - BookingService, QuotationService, PaymentService              |
|   - AvailabilityService, CatalogueService, ContentService         |
|   - Coordinates multi-step transactions using pg client           |
|                                                                   |
| [ Repository Layer (Data Access & SQL) ]                          |
|   - Pure parameterized SQL queries with pg                        |
|                                                                   |
| [ Background Workers ]                                            |
|   - QuotationExpiryWorker (every 60s, row locking & idempotency)  |
|                                                                   |
| [ External Integrations ]                                         |
|   - S3/R2 Storage Adapter (presigned URLs)                        |
|   - OTP Provider Adapter (SMS / WhatsApp)                        |
+-------------------------------------------------------------------+
                            │
                            ▼
       [ Neon PostgreSQL (Single pg.Pool, SSL, Pool sizing) ]
```

### Standard Response Envelopes

#### Success Envelope (`200 OK` / `201 Created`)
```json
{
  "data": { ... },
  "meta": { ... }
}
```

#### Error Envelope (`4xx` / `5xx`)
```json
{
  "error": {
    "code": "SLOT_CONFLICT",
    "message": "The selected time is no longer available.",
    "details": []
  },
  "requestId": "c1f7b9e0-8b1e-4c7b-a01b-9e4a3b7d1e8a"
}
```

---

## 3. Directory Structure

```text
backend/ (Root: E:\glamup_BE)
├── src/
│   ├── app.ts                         # Express app assembly & global middlewares
│   ├── server.ts                      # Process bootstrap, pool initialization, graceful shutdown
│   ├── config/
│   │   ├── env.ts                     # Zod validated process.env configuration
│   │   └── database.ts                # pg.Pool singleton, health check & query helper
│   ├── routes/
│   │   └── v1/
│   │       ├── index.ts               # Router aggregator (/api/v1)
│   │       ├── public.routes.ts       # Public catalogue & availability
│   │       ├── booking.routes.ts      # Guest booking & payment claims
│   │       ├── auth.routes.ts         # Customer OTP auth & admin auth
│   │       ├── customer.routes.ts     # Customer private booking tracking
│   │       ├── admin-booking.routes.ts # Admin booking management & quotations
│   │       ├── admin-payment.routes.ts # Admin payment verification queue
│   │       ├── admin-availability.routes.ts # Admin calendar management
│   │       ├── admin-service.routes.ts # Service catalogue management
│   │       ├── admin-content.routes.ts # Portfolio upload intents & metadata
│   │       └── admin-settings.routes.ts # Business settings & policies
│   ├── controllers/                   # Request unpacking, service calls, response mapping
│   ├── services/                      # Business logic, state machines, transactions
│   ├── repositories/                  # Pure parameterized SQL with pg
│   ├── validators/                    # Zod schemas for query, params, body
│   ├── middleware/                    # Error handler, auth guards, rate limits, request ID
│   ├── jobs/                          # 60s background quote expiry worker
│   ├── integrations/                  # S3/R2 storage & OTP provider adapters
│   ├── utils/                         # Phone E.164, tokens/HMAC, error classes, logger
│   └── types/                         # TypeScript interfaces, enums, DTOs
├── migrations/                        # Versioned SQL migration files
├── scripts/
│   └── migrate.ts                     # Migration runner script
├── tests/
│   ├── unit/                          # Validator, utility & service tests
│   ├── integration/                   # Repository & transaction tests against PostgreSQL
│   └── api/                           # Supertest end-to-end route tests
├── package.json
├── tsconfig.json
├── IMPLEMENTATION_PLAN.md
├── TASKS.md
├── CONTEXT.md
└── .env.example
```

---

## 4. Database Schema & Migration Strategy

### Extensions
- `uuid-ossp`
- `btree_gist` (enables composite UUID + `tstzrange` GiST exclusion constraints)

### The 9 Tables
1. **`businesses`**: Root business entity (`00000000-0000-0000-0000-000000000001`).
2. **`business_settings`**: Timezone (`Asia/Kolkata`), contact info, travel fee JSON policy, UPI ID, cancellation terms.
3. **`services`**: Service catalogue, duration, base price, prep/cleanup buffers, active flag.
4. **`customers`**: Persistent customer records, normalized `phone_e164`, unique `(business_id, phone_e164)`.
5. **`availability_slots`**: Artist manual schedule blocks (`available` or `unavailable`).
6. **`bookings`**: Booking lifecycle states, event address, service/buffer snapshots, generated `reserved_range` `tstzrange`, and GiST exclusion constraint.
7. **`quotation_revisions`**: Immutable revision history with payment deadlines and immutability trigger.
8. **`payments`**: Payment claims, verification records, audit timestamps, and link to quotation revision.
9. **`content_items`**: Portfolio media metadata, public URL, dimensions, video duration, consent tracking, and publication flag.

---

## 5. Booking & Payment State Machine

```mermaid
stateDiagram-v2
    [*] --> requested : Guest submits POST /bookings
    requested --> awaiting_advance : Artist issues Quote (POST /admin/bookings/:id/quotations)
    requested --> rejected : Artist rejects (POST /admin/bookings/:id/reject)
    requested --> cancelled : Customer/Artist cancels

    awaiting_advance --> payment_verification : Customer submits payment claim
    awaiting_advance --> expired : Quote payment_deadline passes (Worker)
    awaiting_advance --> cancelled : Cancelled under policy

    payment_verification --> confirmed : Artist verifies advance (POST /admin/payments/:id/verify)
    payment_verification --> awaiting_advance : Artist rejects claim & deadline not passed
    payment_verification --> expired : Artist rejects claim & deadline passed
    payment_verification --> cancelled : Cancelled under policy

    confirmed --> completed : Service completed (POST /admin/bookings/:id/complete)
    confirmed --> cancelled : Cancelled under policy

    rejected --> [*]
    cancelled --> [*]
    expired --> [*]
    completed --> [*]
```

---

## 6. Phase-by-Phase Execution Plan

- **Phase 1: Foundation, Database & Tooling** — Tooling setup, TypeScript config, Express 5 app, Zod env validation, PostgreSQL connection pool, migration runner, structured logging, error handler, health route.
- **Phase 2: Public Catalogue & Availability** — Services, business settings, bookable availability calculator, and portfolio endpoints.
- **Phase 3: Guest Booking Request Engine** — Phone normalization, atomic customer find/create, service snapshotting, guest booking creation, and high-entropy access token hashing.
- **Phase 4: Artist Authentication & Booking Management** — Owner session cookies, `requireAdmin` guard, admin booking listing/details, request rejection, and completion handlers.
- **Phase 5: Quotation Issuance & Calendar Slot Protection** — Availability containment validation, transactional quotation revision inserts, booking status transition to `awaiting_advance`, and GiST exclusion conflict handling (`409 SLOT_CONFLICT`).
- **Phase 6: Payment Claim & Verification** — Guest payment claim submission, admin verification queue, manual advance verification (atomic confirmation), and claim rejection logic.
- **Phase 7: Background Quotation Expiry Worker** — Row-locking cron job (`SELECT ... FOR UPDATE SKIP LOCKED`) running every minute to expire unpaid bookings and release reserved time slots.
- **Phase 8: Availability CRUD, Content Management & Settings** — Admin calendar management, presigned upload authorization for portfolio media, client consent validation, and business settings.
