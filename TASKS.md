# Glamup With Rumsha — Phase-Wise Task List

**Progress:** 57 / 57 Tasks Completed (100%)  
**Current Phase:** All Phases Completed — Production Ready & Fully Tested  
**Last Updated:** 2026-11-27

> **MAINTENANCE RULES:**
> 1. Check off tasks `[x]` as they are completed and update the progress counter.
> 2. Never mark a task as completed without running and passing verification tests.
> 3. Update `CONTEXT.md` whenever an architectural change or significant pivot occurs.

---

## Phase 1: Foundation, Database & Tooling
*Objective: Establish project structure, dependencies, TypeScript configuration, database connection pool, migrations, structured logging, and error handling.*

- [x] **T1.1**: Initialize `package.json` with ESM (`"type": "module"`), scripts (`dev`, `build`, `start`, `test`, `lint`, `typecheck`, `migrate`), and install runtime and dev dependencies.
- [x] **T1.2**: Create `tsconfig.json` with strict type checking, ES2022 target, and NodeNext module resolution.
- [x] **T1.3**: Implement environment configuration validator in `src/config/env.ts` using Zod (validates `PORT`, `DATABASE_URL`, `SESSION_SECRET`, etc.).
- [x] **T1.4**: Implement PostgreSQL connection pool singleton in `src/config/database.ts` with graceful shutdown and query helpers.
- [x] **T1.5**: Implement structured logger in `src/utils/logger.ts` using Pino and request-id middleware in `src/middleware/request-id.middleware.ts`.
- [x] **T1.6**: Implement custom error classes in `src/utils/errors.ts` and central error middleware in `src/middleware/error-handler.middleware.ts`.
- [x] **T1.7**: Create SQL migrations (001–008) in `migrations/` covering extensions, 9 tables, indexes, triggers, and the initial business seed.
- [x] **T1.8**: Create migration runner in `scripts/migrate.ts` and test database migration execution.
- [x] **T1.9**: Create Express app in `src/app.ts` with Helmet, CORS, JSON body parser, cookie-parser, rate limiter, and health check route `GET /api/v1/health`.
- [x] **T1.10**: Create server entry point in `src/server.ts` with signal handlers (`SIGTERM`, `SIGINT`) and pool draining.

---

## Phase 2: Public Catalogue & Availability
*Objective: Implement public read endpoints for business profile, active services, bookable availability slots, and published portfolio content.*

- [x] **T2.1**: Implement `business.repository.ts` and `service.repository.ts` with parameterized queries.
- [x] **T2.2**: Implement `availability.repository.ts` and `content.repository.ts` for public queries.
- [x] **T2.3**: Implement `catalogue.service.ts` for active service listing and public business profile.
- [x] **T2.4**: Implement `availability.service.ts` slot computation (checks available slots, excludes unavailable slots and reserved active bookings).
- [x] **T2.5**: Implement `public.controller.ts` and route handlers in `src/routes/v1/public.routes.ts`:
  - `GET /api/v1/public/business`
  - `GET /api/v1/public/services`
  - `GET /api/v1/public/services/:serviceId`
  - `GET /api/v1/public/availability`
  - `GET /api/v1/public/portfolio`
- [x] **T2.6**: Write unit and integration tests for public endpoints, verifying that inactive services, private notes, and non-consented media are excluded.

---

## Phase 3: Guest Booking Request Engine
*Objective: Allow customers to submit travel booking requests without passwords, snapshot service details, and issue secure access tokens.*

- [x] **T3.1**: Implement phone normalization utility in `src/utils/phone.ts` (E.164 standard) and token utilities in `src/utils/tokens.ts` (HMAC hashing).
- [x] **T3.2**: Implement `customer.repository.ts` to find or create customer atomically by `(business_id, phone_e164)`.
- [x] **T3.3**: Implement `booking.repository.ts` for inserting guest bookings with service snapshots.
- [x] **T3.4**: Implement Zod validation schema in `src/validators/booking.validator.ts` for guest booking payload.
- [x] **T3.5**: Implement `booking.service.ts` to execute guest booking creation transaction:
  - Customer find/create
  - Active service verification & snapshot capture
  - Initial `requested` status insertion
  - High-entropy access token generation and hash storage
- [x] **T3.6**: Implement routes in `src/routes/v1/booking.routes.ts`:
  - `POST /api/v1/bookings`
  - `GET /api/v1/bookings/:bookingId/status` (access token protected)
- [x] **T3.7**: Write integration tests for guest booking: verify customer deduplication, snapshot integrity, and refusal of past event times.

---

## Phase 4: Artist Authentication & Booking Management
*Objective: Secure artist dashboard with session authentication, role guards, booking listing/filtering, and status transition controls.*

- [x] **T4.1**: Implement artist auth service in `src/services/auth.service.ts` with password/secret verification and session token generation.
- [x] **T4.2**: Implement `requireAdmin` authentication middleware in `src/middleware/auth.middleware.ts` reading secure HTTP-only cookies.
- [x] **T4.3**: Implement admin auth routes in `src/routes/v1/auth.routes.ts`:
  - `POST /api/v1/admin/auth/login`
  - `POST /api/v1/admin/auth/logout`
  - `GET /api/v1/admin/auth/session`
- [x] **T4.4**: Implement admin booking queries in `booking.repository.ts` with status and date filtering.
- [x] **T4.5**: Implement `admin-booking.controller.ts` and routes in `src/routes/v1/admin-booking.routes.ts`:
  - `GET /api/v1/admin/bookings`
  - `GET /api/v1/admin/bookings/:bookingId`
  - `POST /api/v1/admin/bookings/:bookingId/reject`
  - `POST /api/v1/admin/bookings/:bookingId/cancel`
  - `POST /api/v1/admin/bookings/:bookingId/complete`
- [x] **T4.6**: Write tests ensuring unauthenticated requests are rejected (`401 UNAUTHENTICATED`) and invalid transitions return `409 INVALID_STATE_TRANSITION`.

---

## Phase 5: Quotation Issuance & Calendar Slot Protection
*Objective: Allow artist to issue immutable quotation revisions with payment deadlines and reserve the calendar slot under GiST exclusion protection.*

- [x] **T5.1**: Implement `quotation.repository.ts` for inserting immutable quotation revisions.
- [x] **T5.2**: Implement Zod schema in `src/validators/quotation.validator.ts` (positive total, travel fee, advance <= total, future deadline).
- [x] **T5.3**: Implement quotation issuance in `src/services/quotation.service.ts`:
  - Lock booking row (`SELECT ... FOR UPDATE`)
  - Check availability slot containment and no unavailable overlap
  - Insert `quotation_revisions` row
  - Update booking status to `awaiting_advance` with quote snapshot
  - Catch PostgreSQL exclusion violations and map to `409 SLOT_CONFLICT`
- [x] **T5.4**: Mount route `POST /api/v1/admin/bookings/:bookingId/quotations`.
- [x] **T5.5**: Write concurrency tests: simulate two simultaneous quotation issuances for overlapping dates to verify GiST exclusion constraint blocks one with `409 SLOT_CONFLICT`.

---

## Phase 6: Payment Claim & Verification
*Objective: Enable guest payment claims and provide artist verification queue with atomic booking confirmation.*

- [x] **T6.1**: Implement `payment.repository.ts` for payment records and queries.
- [x] **T6.2**: Implement Zod validation schema in `src/validators/payment.validator.ts` for payment claims and verification.
- [x] **T6.3**: Implement payment claim submission in `src/services/payment.service.ts`:
  - Verify booking is `awaiting_advance` and quote deadline is not passed
  - Create payment record with status `submitted`
  - Transition booking to `payment_verification`
- [x] **T6.4**: Implement payment verification in `src/services/payment-verification.service.ts`:
  - Verify claim amount matches advance
  - Update payment to `verified`
  - Transition booking to `confirmed` atomically
- [x] **T6.5**: Implement payment rejection:
  - If quote deadline still valid: return booking to `awaiting_advance`
  - If quote deadline passed: mark booking `expired`
- [x] **T6.6**: Mount routes:
  - `POST /api/v1/bookings/:bookingId/payment-claims` (guest/token)
  - `GET /api/v1/admin/payments` (admin)
  - `GET /api/v1/admin/payments/:paymentId` (admin)
  - `POST /api/v1/admin/payments/:paymentId/verify` (admin)
  - `POST /api/v1/admin/payments/:paymentId/reject` (admin)
- [x] **T6.7**: Write integration tests: verify claim never confirms, insufficient advance fails verification, and verification confirms atomically.

---

## Phase 7: Background Quotation Expiry Worker
*Objective: Automated 60-second cron job expiring unpaid quotations past their deadlines to release calendar slots.*

- [x] **T7.1**: Implement `quotation-expiry.service.ts`:
  - Select expired `awaiting_advance` bookings with row locks (`FOR UPDATE SKIP LOCKED`)
  - Re-verify payment and quotation status
  - Transition eligible bookings to `expired`
  - Preserve `payment_verification` claims submitted prior to deadline
- [x] **T7.2**: Implement worker runner in `src/jobs/quote-expiry.worker.ts` with timer and graceful shutdown hook.
- [x] **T7.3**: Write unit and integration tests: verify worker is idempotent, releases GiST exclusion lock, and ignores non-expired or terminal bookings.

---

## Phase 8: Availability CRUD, Content Management & Settings
*Objective: Provide administrative controls for calendar availability, direct-to-storage media uploads with client consent, and business settings.*

- [x] **T8.1**: Implement admin availability CRUD endpoints (`GET`, `POST`, `PATCH`, `DELETE /api/v1/admin/availability`) preventing edits that invalidate active reservations.
- [x] **T8.2**: Implement S3/R2 storage adapter in `src/integrations/storage/s3-storage.adapter.ts` for generating presigned upload URLs.
- [x] **T8.3**: Implement content upload intent endpoint `POST /api/v1/admin/content/upload-intents`.
- [x] **T8.4**: Implement content metadata CRUD and publishing endpoints (`GET`, `POST`, `PATCH`, `POST /publish`, `POST /unpublish /api/v1/admin/content/*`), enforcing consent before publishing.
- [x] **T8.5**: Implement business settings read/update endpoints (`GET`, `PATCH /api/v1/admin/settings`).
- [x] **T8.6**: Implement customer phone OTP verification flow (`POST /api/v1/auth/otp/request`, `POST /api/v1/auth/otp/verify`, `GET /api/v1/customer/bookings`).
- [x] **T8.7**: Run full test suite across all 8 phases and produce release readiness verification report.

---

## Phase 9: Testing Hardening & Repository Hygiene
*Objective: Expand end-to-end API test suites, cover edge cases, enforce repository ignore rules, and maintain 100% green test and type check builds.*

- [x] **T9.1**: Configure comprehensive `.gitignore` covering environment files, build artifacts, test coverage, logs, editor settings, and SQLite/Prisma caches.
- [x] **T9.2**: Add Customer OTP & Booking History API test suite (`tests/api/customer-otp.test.ts`) covering request, verify, session cookie issuance, and authenticated bookings retrieval.
- [x] **T9.3**: Add Admin Availability API test suite (`tests/api/admin-availability.test.ts`) covering slot listing, date range validation, GiST reservation collision prevention, and deletion.
- [x] **T9.4**: Add Admin Settings API test suite (`tests/api/admin-settings.test.ts`) covering profile/policy retrieval, email/number validation, empty payload rejection, and patch updates.
- [x] **T9.5**: Add Security Middleware & Schemas test suites (`tests/api/ping-and-security.test.ts`, `tests/unit/validation-schemas.test.ts`) covering Helmet headers, request correlation IDs, standard error envelopes, and Zod validator schemas (94/94 passing tests).

---

## Phase 10: Cloudinary Storage & Nodemailer Email OTP (S3 & SMS Standby)
*Objective: Switch active storage to Cloudinary while retaining S3 on standby; switch customer OTP verification to Nodemailer email transport while retaining phone/SMS on standby; document all environment variables in `.env.example`.*

- [x] **T10.1**: Implement `CloudinaryStorageAdapter` in `src/integrations/storage/cloudinary-storage.adapter.ts` for signed direct-to-cloud uploads (timestamp, signature, apiKey, folder).
- [x] **T10.2**: Maintain `S3StorageAdapter` in `src/integrations/storage/s3-storage.adapter.ts` on standby and update `ContentService` (`src/services/content.service.ts`) to route to Cloudinary by default.
- [x] **T10.3**: Implement `NodemailerAdapter` in `src/integrations/email/nodemailer.adapter.ts` with branded HTML OTP templates, transport fallback, and logging.
- [x] **T10.4**: Update `OtpService` (`src/services/otp.service.ts`) and `CustomerController` (`src/controllers/customer.controller.ts`) to use Nodemailer email verification as active channel while keeping phone SMS verification on standby.
- [x] **T10.5**: Add integration unit tests (`tests/unit/integrations-adapters.test.ts`) covering Cloudinary upload intents, S3 standby, Nodemailer email transport, and dual OTP channels (18 suites, 105 tests passing, 0 type errors).
- [x] **T10.6**: Document all active and standby variables in `.env.example` and update Zod schema in `src/config/env.ts`.
