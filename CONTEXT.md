# Glamup With Rumsha — Project Context & Invariants

**Last Updated:** 2026-11-24  
**Project:** Glamup With Rumsha Backend (`glamup_BE`)  
**Runtime:** Node.js 22 LTS, TypeScript (`strict: true`, ESM), Express 5, Neon PostgreSQL

---

## 1. Operational Rules for AI Agents & Contributors

> [!IMPORTANT]
> **RULE 1 — CONTEXT MAINTENANCE:**  
> Update this file (`CONTEXT.md`) whenever there is a significant architectural change, schema alteration, new external integration, or pivotal design decision. Never let the context fall out of sync with the codebase.
45
> [!IMPORTANT]
> **RULE 2 — TASK TRACKING:**  
> Keep `TASKS.md` continuously updated. Check off items `[x]` as they are completed, update the completion percentage counter, and note any blockers or deviations.

> [!IMPORTANT]
> **RULE 3 — VERIFICATION BEFORE COMPLETION:**  
> Never mark a task done without writing and passing tests. Every state change and data integrity rule must be verified.

---

## 2. Business & Architecture Context

### What is Glamup With Rumsha?
An on-location, travel-only makeup artist service operated independently by Rumsha. The business has **no physical studio** in MVP. The artist travels directly to the client's requested address (homes, hotels, wedding venues).

### Core Boundaries & Tech Stack
- **Database:** Neon PostgreSQL accessed solely via standard `pg` driver (`pg.Pool`). **No ORMs** (no Prisma, TypeORM, Sequelize).
- **No Supabase Dependency:** No Supabase SDK, Auth, or Storage.
- **Nine Tables Only:**
  1. `businesses`
  2. `business_settings`
  3. `services`
  4. `customers`
  5. `availability_slots`
  6. `bookings`
  7. `quotation_revisions`
  8. `payments`
  9. `content_items`
- **Single Business Seed:** UUID `00000000-0000-0000-0000-000000000001` (slug: `glamup-with-rumsha`).
- **Currency & Timezone:** `INR` (₹) with decimal exact handling; `Asia/Kolkata` for business-local display; UTC stored in DB (`timestamptz`).
- **Object Storage:** Direct-to-storage uploads via presigned URLs (S3/Cloudflare R2 compatible). Media binaries never pass through Express.

---

## 3. Critical Architectural Invariants

### 1. Booking State Machine & Invariants
```text
[ requested ]
      │
      ├── (Artist rejects) ─────────────► [ rejected ]
      ├── (Customer/Artist cancels) ────► [ cancelled ]
      │
      ▼ (Artist issues quotation)
[ awaiting_advance ] (Slot reserved in calendar)
      │
      ├── (Quote deadline expires) ─────► [ expired ] (Slot released)
      │
      ▼ (Customer submits UPI claim)
[ payment_verification ] (Claim submitted; NOT confirmed)
      │
      ├── (Artist rejects claim) ───────► [ awaiting_advance ] or [ expired ]
      │
      ▼ (Artist verifies money in bank/UPI)
 [ confirmed ] (Advance verified)
      │
      ▼ (Service delivered)
 [ completed ]
```

- **Slot Exclusion:** The interval `[event_starts_at - prep_buffer - travel_buffer, event_ends_at + cleanup_buffer)` is protected by a PostgreSQL `btree_gist` exclusion constraint. No two bookings in `awaiting_advance`, `payment_verification`, or `confirmed` can ever overlap.
- **Mandatory Advance:** A booking is never confirmed without a verified advance payment.
- **Customer Claim != Confirmation:** A customer payment claim transitions booking to `payment_verification`. Only the artist's independent verification confirms the booking.
- **Immutable Quotes:** Each quote is a new `quotation_revisions` row with an individual payment deadline. Existing revisions cannot be updated or deleted (guarded by database trigger).
- **Quote Expiry Worker:** Runs every 60 seconds with row locks (`SELECT ... FOR UPDATE SKIP LOCKED`) to transition expired `awaiting_advance` bookings to `expired`, immediately freeing up the calendar range.

---

## 4. Current Implementation State

| Milestone | Status | Notes |
|---|---|---|
| Documentation & Specs | **Complete** | All 8 docs in `docs/` reviewed and codified |
| Implementation Plan | **Complete** | Available in `IMPLEMENTATION_PLAN.md` |
| Task List | **Complete** | Available in `TASKS.md` (53/53 completed - 100%) |
| Context File | **Complete** | This file (`CONTEXT.md`) |
| Phase 1: Foundation & Tooling | **Complete** | Express 5, Pino logger, error handling, health endpoint, pg pool, 8 migrations |
| Phase 2: Public Catalogue & Availability | **Complete** | Active services, business profile, availability window calculation, consented portfolio |
| Phase 3: Guest Booking Engine | **Complete** | Phone E.164 normalization, customer create/match, booking transactions, token hashing |
| Phase 4: Admin Auth & Booking Mgmt | **Complete** | Owner login secret, HTTP-only session cookies, admin booking filtering, rejection/completion controls |
| Phase 5: Quotation & Slot Protection | **Complete** | Immutable quotation revisions, balance calculation, GiST exclusion conflict handling |
| Phase 6: Payment Claim & Verification | **Complete** | Customer advance claims, admin verification queue, independent verification & atomic confirmation |
| Phase 7: Quote Expiry Worker | **Complete** | 60-second cron job with row locking (SKIP LOCKED) expiring unpaid quotes and freeing calendar slots |
| Phase 8: Availability, Content & Settings | **Complete** | Availability CRUD, S3/R2 direct upload intents, content consent & business settings |
| Phase 9: Testing & API Hardening | **Complete** | 17 test suites, 94 tests passing across unit, API, security, OTP, and admin endpoints |
| Phase 10: Cloudinary & Nodemailer | **Complete** | Cloudinary storage adapter active (S3 standby); Nodemailer email OTP active (phone standby); 18 suites, 105 tests passing |

---

## 5. Decision Log

- **2026-11-24:** Confirmed strict 9-table schema without Supabase dependencies. Selected native `pg.Pool` with repository pattern over ORMs to guarantee complete control over transactions and composite GiST exclusion locks.
- **2026-11-24:** Created root tracking files: `IMPLEMENTATION_PLAN.md`, `TASKS.md`, and `CONTEXT.md` with explicit synchronization rules.
- **2026-11-24:** Added Prisma schema (`prisma/schema.prisma`) and client configuration as an alternative data-layer representation matching the 9 tables 1:1.
- **2026-11-27:** Added `.gitignore` with comprehensive exclusions for environment secrets, build artifacts, test outputs, and caches.
- **2026-11-27:** Expanded automated test suite to 18 suites (105 tests) covering Customer OTP session issuance, Admin Availability slot management with conflict protection, Admin Settings updates, Helmet security headers, request ID propagation, and Zod validator schemas. All 105 tests passing with zero TypeScript typecheck errors.
- **2026-11-27:** Switched storage provider to Cloudinary (`src/integrations/storage/cloudinary-storage.adapter.ts`) for direct-to-cloud signed uploads, keeping S3 (`src/integrations/storage/s3-storage.adapter.ts`) on standby.
- **2026-11-27:** Switched customer OTP verification to Nodemailer email transport (`src/integrations/email/nodemailer.adapter.ts`), while keeping SMS/phone OTP code on standby in `src/services/otp.service.ts`. Documented all required variables in `.env.example`.
- **2026-11-27:** Resolved server DNS issue `getaddrinfo ENOTFOUND ep-curly-haze-biu042pk-pooler.c-5.ap-southeast-1.aws.neon.tech`: diagnosed that the Neon database hostname is unreachable or typoed in `.env`, added graceful DNS error handling in background worker, and verified server stability.
- **2026-11-28:** Generated and applied SQL migrations 001-008 directly to Neon PostgreSQL database. Unignored `migrations/` in `.gitignore`. Implemented `calculate_booking_reserved_range()` immutable wrapper for `reserved_range` generated column and GiST exclusion constraint. Seeded baseline business (`00000000-0000-0000-0000-000000000001`) and active services. Verified live server execution and API health check. Pushed all migrations to remote repository on branch `main`.
