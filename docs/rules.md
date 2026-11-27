# Glamup With Rumsha — Backend Business Rules

**Version:** 1.0  
**Authority:** Mandatory rules for all API endpoints, background jobs and database writes.

## 1. Business identity and scope

1. MVP contains one active business: Glamup With Rumsha.
2. The seeded business UUID is `00000000-0000-0000-0000-000000000001`.
3. Every business-owned row must use this business ID.
4. The artist travels to the customer's address. Do not offer studio booking in the MVP.
5. Do not create staff or multi-artist scheduling features.

## 2. Customer rules

1. Customers may book without creating an account.
2. Every accepted booking request must be linked to a persistent `customers` row.
3. Normalize phone numbers to E.164 before matching or saving.
4. Match customers using `(business_id, phone_e164)`.
5. Email is optional and is not a unique customer key.
6. Do not merge two customer records solely because their email addresses match.
7. A phone number or email entered into a form is not proof of identity.
8. Return customer booking history only after OTP or an equivalent verified challenge.
9. Never return `internal_notes` from public or customer self-service endpoints.

## 3. Service rules

1. Only active services appear in public service listings and may be selected for a new booking.
2. `base_price` is indicative; the artist's quotation is the final offer.
3. At booking creation, snapshot the selected service name, duration, preparation buffer and cleanup buffer.
4. Editing a service later must not change existing booking snapshots.
5. A service referenced by a booking is deactivated, not hard-deleted.

## 4. Availability rules

1. Availability is entered manually by the artist.
2. Each slot has `starts_at`, `ends_at`, and status `available` or `unavailable`.
3. `ends_at` must be later than `starts_at`.
4. A requested booking interval must be fully contained in one available slot.
5. Any overlap with an unavailable slot makes the requested interval unavailable.
6. The public API must not return private availability notes.
7. Availability is not a reservation. A `requested` booking does not block the calendar.
8. Issuing a quotation changes the booking to `awaiting_advance` and reserves its full calculated interval.
9. Availability edits may not invalidate an active reservation.
10. The database exclusion constraint is the final protection against two overlapping active reservations.
11. A conflict detected during a transaction returns `409 SLOT_CONFLICT`.

## 5. Booking rules

1. New guest requests start in `requested`.
2. `requested` means received, not accepted and not confirmed.
3. Only the artist can issue a quotation or reject a request.
4. Only `requested` bookings can receive their first quotation.
5. The booking must reference a customer and service belonging to the same business.
6. Event start must be in the future at request time.
7. `people_count` must be at least 1 and within the configured product limit.
8. Required event address must be present because the artist travels to the customer.
9. Booking interval includes service duration plus the applicable preparation, travel and cleanup buffers.
10. A booking in `awaiting_advance`, `payment_verification`, or `confirmed` reserves the calculated interval.
11. A booking is never confirmed merely because a customer submits a request, accepts a quote, or uploads payment proof.
12. Terminal states are `rejected`, `cancelled`, `expired`, and `completed`; no ordinary action may reopen them.
13. `completed` is reachable only from `confirmed`.
14. Cancellation must preserve the booking and payment history.

## 6. Quotation rules

1. Every quotation must have a positive `quoted_total`.
2. `travel_fee` must be zero or greater.
3. `advance_required` must be greater than zero and no greater than `quoted_total`.
4. `balance_due = quoted_total - advance_required`.
5. All money values use exact decimal/numeric handling; do not use JavaScript floating-point arithmetic for financial calculations.
6. Currency defaults to `INR`.
7. Every quotation must have a future `payment_deadline` when issued.
8. The artist chooses the deadline individually for each quotation.
9. Each quotation is stored as a new `quotation_revisions` row.
10. Existing quotation revisions are immutable. Do not update or delete them.
11. The booking row stores a snapshot of the currently active quotation and points to its revision.
12. Creating the quotation revision, updating the booking's current quote fields, changing status to `awaiting_advance`, and reserving the time interval occur in one database transaction.
13. If availability or exclusion validation fails, the entire transaction rolls back.
14. A revised quote, if later supported, must create a new revision and follow a separately defined transition. Do not overwrite a previous revision.

## 7. Payment rules

1. Advance is mandatory for every confirmed booking.
2. MVP payment collection is UPI-first and manually verified.
3. Payment claim and payment verification are different events.
4. Customer-submitted amount/reference/proof are unverified claims.
5. The artist must independently verify receipt in the UPI/bank account.
6. A booking can become `confirmed` only when the advance payment is verified and the verified amount is at least the active quotation's required advance.
7. Payment verification and booking confirmation occur in one transaction.
8. A payment must reference the same booking as its quotation revision.
9. Do not mark a payment verified based only on a screenshot.
10. Do not accept an advance claim after the quotation deadline.
11. A payment claim submitted before the deadline moves the booking to `payment_verification`; the booking remains reserved while the artist reviews it.
12. If a claim is rejected and the quotation is still valid, return the booking to `awaiting_advance`.
13. If a claim is rejected after the deadline, expire the booking and release the interval.
14. Never expose artist-only verification notes to customers.
15. Keep payment status separate from booking status.

## 8. Quote expiry rules

1. A background worker checks expired quotations at least once per minute.
2. It processes only `awaiting_advance` bookings whose current quote deadline is in the past.
3. It rechecks booking status, current quotation ID and payment state while holding a row lock.
4. It does not expire `payment_verification` bookings with a claim submitted before the deadline.
5. It does not modify confirmed, rejected, cancelled, expired or completed bookings.
6. Repeated worker execution must be idempotent.
7. Expiry changes booking status to `expired`, releasing its reservation from the active booking exclusion set.

## 9. Media and consent rules

1. Image/video bytes live in external object storage, not PostgreSQL.
2. PostgreSQL stores URL and metadata in `content_items`.
3. Allowed content MIME types begin with `image/` or `video/`; the server must also enforce an explicit allowlist.
4. Upload authorization is short-lived and scoped to one object key and maximum size.
5. The browser uploads directly to object storage; the Node API does not proxy large video files.
6. Only the artist can create, update, publish or delete content metadata.
7. A portfolio item is public only when `is_published = true` and `consent_given = true`.
8. Do not publish identifiable client photos/videos without documented consent.
9. Public APIs never expose storage credentials or signed upload credentials after expiry.

## 10. Security rules

1. Neon credentials are server-side secrets.
2. Every `/admin` API endpoint requires server-side authentication and authorization.
3. Customer OTP endpoints require rate limits and abuse controls.
4. Booking submission requires rate limiting and input validation.
5. Use parameterized SQL exclusively.
6. Validate UUIDs, timestamps, money values, enum values and string lengths at the API boundary.
7. Never trust business IDs, status values, verified amounts or admin flags supplied by an untrusted client.
8. Do not return stack traces, SQL text, secrets, OTPs or internal notes.
9. Use secure HTTP-only cookies for browser sessions.
10. Restrict CORS to the configured frontend origin.

## 11. Required transaction boundaries

| Operation | Must be atomic |
|---|---|
| Guest booking creation | Find/create customer + create booking |
| Issue quotation | Lock booking + check availability + insert revision + update booking quote snapshot/status |
| Submit payment claim | Insert payment claim + update booking to `payment_verification` |
| Verify advance | Update payment verified fields + update booking to `confirmed` |
| Reject payment claim | Update payment status + return booking to `awaiting_advance` or mark expired |
| Expire quote | Lock/recheck booking + mark expired |

## 12. Error behavior

| Condition | HTTP | Error code |
|---|---:|---|
| Invalid request data | 400 | `VALIDATION_ERROR` |
| Missing/invalid authentication | 401 | `UNAUTHENTICATED` |
| Authenticated but not allowed | 403 | `FORBIDDEN` |
| Resource does not exist or is not visible | 404 | `NOT_FOUND` |
| Duplicate/idempotency conflict | 409 | `CONFLICT` |
| Slot overlaps another reservation | 409 | `SLOT_CONFLICT` |
| Invalid state transition | 409 | `INVALID_STATE_TRANSITION` |
| Quote deadline passed | 409 | `QUOTE_EXPIRED` |
| Rate limit exceeded | 429 | `RATE_LIMITED` |
| Unexpected server failure | 500 | `INTERNAL_ERROR` |
