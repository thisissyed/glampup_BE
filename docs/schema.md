# Glamup With Rumsha — PostgreSQL Schema Specification

**Version:** 1.0  
**Database:** Neon PostgreSQL  
**Schema namespace:** `public`  
**Business timezone:** `Asia/Kolkata`  
**Currency default:** `INR`  
**Table count:** 9

> This document describes the agreed nine-table model. The SQL migration file is the executable source for exact column types, constraints, indexes and trigger definitions. This document does not claim that the migration has been executed against a live Neon database.

## 1. Entity relationship overview

```mermaid
erDiagram
    businesses ||--|| business_settings : configures
    businesses ||--o{ services : offers
    businesses ||--o{ customers : owns
    businesses ||--o{ availability_slots : manages
    businesses ||--o{ bookings : receives
    businesses ||--o{ content_items : publishes
    customers ||--o{ bookings : places
    services ||--o{ bookings : selected_for
    bookings ||--o{ quotation_revisions : has
    bookings ||--o{ payments : receives
    quotation_revisions ||--o{ payments : referenced_by
```

`quotation_revisions` and `payments` obtain their business context through `bookings`; they do not need a duplicated `business_id`.

## 2. Tables

### 2.1 `businesses`

One row represents the business identity.

| Column | Meaning |
|---|---|
| `id` UUID PK | Business identifier |
| `name` text | Public business name |
| `slug` text UNIQUE | URL-safe business identifier |
| `is_active` boolean | Whether the business is active |
| `created_at`, `updated_at` | Audit timestamps |

Seed row: `Glamup With Rumsha`, slug `glamup-with-rumsha`, UUID `00000000-0000-0000-0000-000000000001`.

### 2.2 `business_settings`

One-to-one configuration row for a business. `business_id` is both PK and FK to `businesses.id`.

| Column | Meaning |
|---|---|
| `business_id` UUID PK/FK | Owning business |
| `timezone` text | Defaults to `Asia/Kolkata` |
| `phone`, `email` | Public contact information |
| `service_area_label` text | Text describing travel/service area |
| `travel_fee_policy` JSONB | Configurable travel fee policy |
| `upi_id` text | UPI payment destination |
| `upi_qr_url` text | Public QR image URL |
| `cancellation_policy` text | Current policy template |
| `verification_reminder_hours` integer | Reminder configuration |
| `created_at`, `updated_at` | Audit timestamps |

### 2.3 `services`

Services offered by the artist.

| Column | Meaning |
|---|---|
| `id` UUID PK | Service identifier |
| `business_id` UUID FK | Owning business |
| `name` text | Service name |
| `description` text | Customer-facing description |
| `duration_minutes` integer/smallint | Base service duration |
| `base_price` numeric | Indicative base price |
| `prep_buffer_minutes` integer/smallint | Preparation time reserved |
| `cleanup_buffer_minutes` integer/smallint | Cleanup time reserved |
| `display_order` integer | Public display ordering |
| `is_active` boolean | Whether customers can select it |
| `created_at`, `updated_at` | Audit timestamps |

Constraints include unique `(business_id, name)` and composite uniqueness needed for same-business booking references.

### 2.4 `customers`

A persistent customer contact record. Guest checkout does not mean that customer data is discarded.

| Column | Meaning |
|---|---|
| `id` UUID PK | Customer identifier |
| `business_id` UUID FK | Owning business |
| `full_name` text | Customer name |
| `phone_e164` text | Normalized phone number |
| `email` text nullable | Optional email |
| `internal_notes` text nullable | Artist-only notes |
| `created_at`, `updated_at` | Audit timestamps |

Unique `(business_id, phone_e164)`. Email is not unique because family members may share an email address. Phone matching is not proof of customer identity; OTP/equivalent verification is required for customer self-service history access.

### 2.5 `availability_slots`

Manual availability calendar. There are no recurring availability-rule or separate blocked-date tables in this MVP.

| Column | Meaning |
|---|---|
| `id` UUID PK | Slot identifier |
| `business_id` UUID FK | Owning business |
| `starts_at` timestamptz | Inclusive start |
| `ends_at` timestamptz | Exclusive end |
| `status` text | `available` or `unavailable` |
| `note` text nullable | Private artist note |
| `created_at`, `updated_at` | Audit timestamps |

Check constraint: `ends_at > starts_at`.

A booking interval must be fully contained in one available slot. Any overlap with an unavailable slot makes the interval unavailable. The public API never exposes private notes.

### 2.6 `bookings`

Central booking record and current booking/quotation snapshot.

| Column | Meaning |
|---|---|
| `id` UUID PK | Booking identifier |
| `business_id` UUID FK | Owning business |
| `customer_id` UUID FK | Customer |
| `service_id` UUID FK | Selected service |
| `status` text | Booking lifecycle state |
| `event_starts_at`, `event_ends_at` timestamptz | Customer event/service interval |
| `event_address` text | Customer's service location |
| `people_count` integer | Number of people |
| `customer_notes` text | Customer-provided notes |
| `service_name_snapshot` text | Service name at booking time |
| `service_duration_minutes_snapshot` integer | Duration at booking time |
| `prep_buffer_minutes_snapshot` integer | Preparation buffer at booking time |
| `travel_buffer_minutes_snapshot` integer | Travel buffer at booking time |
| `cleanup_buffer_minutes_snapshot` integer | Cleanup buffer at booking time |
| `quoted_total` numeric nullable | Current quoted total |
| `travel_fee` numeric nullable | Current quoted travel fee |
| `advance_required` numeric nullable | Current advance requirement |
| `balance_due` numeric nullable | Current outstanding balance |
| `currency` text | Defaults to `INR` |
| `cancellation_policy_snapshot` text | Policy applicable to this booking |
| `current_quotation_revision_id` UUID nullable | Current quotation revision |
| `reserved_range` generated `tstzrange` | Calculated occupied interval including buffers |
| `created_at`, `updated_at` | Audit timestamps |
| `confirmed_at`, `completed_at`, `cancelled_at` | Lifecycle timestamps |

Booking states:
`requested`, `awaiting_advance`, `payment_verification`, `confirmed`, `rejected`, `cancelled`, `expired`, `completed`.

Composite foreign keys ensure the referenced customer and service belong to the same business as the booking.

The GiST exclusion constraint prevents overlapping `reserved_range` values for bookings in `awaiting_advance`, `payment_verification`, and `confirmed`.

### 2.7 `quotation_revisions`

Immutable quotation history. Each revision captures the terms offered at that time.

| Column | Meaning |
|---|---|
| `id` UUID PK | Quotation revision identifier |
| `booking_id` UUID FK | Parent booking |
| `revision_number` integer | Sequential revision number per booking |
| `quoted_total` numeric | Total quoted amount |
| `travel_fee` numeric | Travel component |
| `advance_required` numeric | Advance due |
| `balance_due` numeric | Balance after advance |
| `currency` text | Currency code |
| `payment_deadline` timestamptz | Exact expiry deadline for this revision |
| `cancellation_policy_snapshot` text | Policy text offered |
| `created_at` timestamptz | Creation time |

Unique `(booking_id, revision_number)`. Update/delete is blocked by an immutability trigger. A new offer is a new revision, not an edit to an old revision. `bookings.current_quotation_revision_id` points to the active revision and is constrained to a revision belonging to the same booking.

### 2.8 `payments`

Payment claims and verification records. Payment status is separate from booking status.

| Column | Meaning |
|---|---|
| `id` UUID PK | Payment record identifier |
| `booking_id` UUID FK | Parent booking |
| `quotation_revision_id` UUID nullable FK | Quotation being paid |
| `payment_purpose` text | `advance`, `balance`, or `refund` |
| `claimed_amount` numeric nullable | Amount customer says they paid |
| `verified_amount` numeric nullable | Amount independently verified |
| `currency` text | Currency code |
| `payment_method` text | `upi`, `cash`, `bank_transfer`, `razorpay`, `other` |
| `status` text | `pending`, `submitted`, `verified`, `rejected`, `refunded`, `partially_refunded` |
| `transaction_reference` text nullable | UPI/bank reference |
| `proof_url` text nullable | Optional externally stored proof URL |
| `submitted_at`, `verified_at` timestamptz | Workflow timestamps |
| `verification_notes` text nullable | Artist-only notes |
| `gateway_payment_id`, `gateway_order_id` text nullable | Reserved for future gateway integration |
| `created_at`, `updated_at` | Audit timestamps |

Composite FK `(quotation_revision_id, booking_id)` ensures a payment cannot reference another booking's quotation revision.

### 2.9 `content_items`

Portfolio and promotional media metadata. Actual binary files are not stored in PostgreSQL.

| Column | Meaning |
|---|---|
| `id` UUID PK | Content identifier |
| `business_id` UUID FK | Owning business |
| `title` text | Display title |
| `description` text | Optional caption |
| `category` text | Portfolio category |
| `mime_type` text | MIME type; must identify image or video |
| `public_url` text | CDN/public media URL |
| `thumbnail_url` text nullable | Preview/thumbnail URL |
| `file_size_bytes` bigint | File size |
| `width`, `height` integer | Media dimensions |
| `duration_seconds` numeric nullable | Video duration |
| `metadata` JSONB | Provider/media metadata |
| `display_order` integer | Display ordering |
| `is_published` boolean | Public visibility |
| `consent_given` boolean | Permission to publish identifiable client media |
| `consent_at` timestamptz nullable | Consent timestamp |
| `created_at`, `updated_at` | Audit timestamps |

Published content requires consent. Public reads return only published rows with consent.

## 3. Relationships and delete policy

- Business owns settings, services, customers, availability slots, bookings and content.
- Customer and service references in a booking must belong to the same business.
- Booking owns quotation revisions and payments.
- A quotation revision belongs to exactly one booking.
- Payment references a quotation revision from the same booking.
- Do not hard-delete bookings or payment records as an ordinary dashboard action.
- Deactivate services instead of deleting services referenced by bookings.
- Preserve quotation revisions as immutable historical records.
- Business deletion is not exposed in the MVP.

## 4. Important indexes and database safeguards

- Unique index on `businesses.slug`.
- Unique `(business_id, phone_e164)` on customers.
- Unique `(business_id, name)` on services.
- Index availability by `(business_id, starts_at, ends_at)`.
- Index bookings by `(business_id, event_starts_at)` and `(business_id, status)`.
- Index payments by `(booking_id, status)`.
- Index quotation revisions by `(booking_id, revision_number)`.
- Index published content by `(business_id, is_published, display_order)`.
- GiST exclusion constraint for overlapping active booking ranges.
- Trigger to update `updated_at`.
- Trigger preventing quotation revision mutation.

## 5. Explicitly absent tables

The following are intentionally not in the nine-table MVP:
- `profiles`
- `business_members`
- `availability_rules`
- `blocked_dates`
- `booking_status_history`
- `media_assets`
- `admin_users`
- `customer_accounts`

Admin authentication is implemented outside this business schema. OTP challenges/sessions may be stored in a dedicated auth/session store or provider; they are not customer-account rows in this nine-table schema. If durable audit history becomes a requirement, add a dedicated audit table in a later reviewed migration rather than silently adding one during implementation.
