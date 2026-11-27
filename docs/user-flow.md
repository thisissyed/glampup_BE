# Glamup With Rumsha — User Flows

**Version:** 1.0  
**Scope:** MVP customer and artist journeys

## 1. Roles

| Role | Access |
|---|---|
| Visitor | Browse public services and published portfolio |
| Guest customer | Submit booking request and submit payment claim using booking reference/access challenge |
| Verified customer | View only their own booking and payment status after OTP/equivalent verification |
| Artist/owner | Access dashboard, manage services, availability, bookings, quotations, payments, settings and portfolio |

There is one artist/owner in the MVP. There is no staff role.

## 2. Public browsing flow

1. Visitor opens the website.
2. Frontend requests `GET /api/v1/public/business`.
3. Frontend requests active services from `GET /api/v1/public/services`.
4. Frontend requests published portfolio content from `GET /api/v1/public/portfolio`.
5. Visitor opens a service and views its description, indicative base price, and estimated duration.
6. Visitor chooses “Request a booking”.

If the API is unavailable, the page displays a retryable error. It must not invent service availability or prices.

## 3. Guest booking request flow

1. Customer selects a service.
2. Customer selects an event date and preferred start time.
3. Frontend requests available time options from `GET /api/v1/public/availability`.
4. Customer enters:
   - Full name.
   - Phone number.
   - Optional email.
   - Event address/customer location.
   - Number of people.
   - Optional notes and event details.
5. Frontend submits `POST /api/v1/bookings`.
6. Backend validates the service is active, date is valid, required fields are present, and request is not malformed.
7. Backend normalizes the phone number to E.164.
8. Backend finds or creates the customer using `(business_id, phone_e164)`.
9. Backend snapshots service name, duration, preparation buffer, cleanup buffer, and other applicable booking details.
10. Backend creates the booking with status `requested`.
11. Backend returns a booking reference and a private access mechanism. Any access token is random, high entropy, returned only once, stored as a hash, and expiry-limited.
12. Frontend displays: “Request received. Your booking is not confirmed yet. The artist will review it and send a quotation.”

A request is not a confirmed booking and does not block the calendar at this stage.

## 4. Artist reviews request

1. Artist signs in to the private dashboard.
2. Dashboard calls `GET /api/v1/admin/bookings?status=requested`.
3. Artist opens a booking and reviews customer details, event date/time, location, selected service and notes.
4. Artist chooses one action:
   - Reject request with a reason.
   - Create and send a quotation.
5. If rejecting, frontend calls `POST /api/v1/admin/bookings/:bookingId/reject`.
6. Backend validates the booking is still `requested`, updates it to `rejected`, and records the reason in the appropriate operational log.
7. Customer is notified through the configured notification channel if one is enabled.

## 5. Artist creates quotation

1. Artist opens a `requested` booking.
2. Artist enters:
   - Service amount/quoted total.
   - Travel fee.
   - Required advance amount.
   - Payment deadline date and time.
   - Cancellation policy text or selected policy snapshot.
3. Frontend sends `POST /api/v1/admin/bookings/:bookingId/quotations`.
4. Backend validates amounts and deadline.
5. Backend starts a transaction and locks the booking and relevant availability rows.
6. Backend checks availability and overlapping reservations.
7. Backend inserts an immutable `quotation_revisions` row with the next revision number.
8. Backend updates the booking's current quotation pointer and current quote snapshot fields.
9. Backend changes status to `awaiting_advance`.
10. Transaction commits.
11. Customer receives the quotation details and UPI payment instructions through the configured notification channel or sees them through a verified booking page.

If the time is no longer available, the API returns `409 SLOT_CONFLICT`; no quotation revision or status change is committed.

## 6. Customer pays advance

1. Customer opens the private booking link or verifies access using OTP.
2. Customer sees the active quotation, amount due as advance, payment deadline, UPI ID/QR instructions, and cancellation policy.
3. Customer pays using their UPI application outside the Glamup website.
4. Customer submits:
   - Claimed amount.
   - Payment method.
   - Transaction reference.
   - Optional proof image URL/file, if proof upload is enabled.
5. Frontend calls `POST /api/v1/bookings/:bookingId/payment-claims`.
6. Backend checks booking status is `awaiting_advance`, current quotation is active, deadline has not passed, claimed amount meets the advance amount, and request belongs to the booking's valid access context.
7. Backend creates a payment record with status `submitted`.
8. Backend changes booking status to `payment_verification`.
9. Frontend displays “Payment submitted for verification. Your booking is not confirmed yet.”

## 7. Artist verifies advance

1. Artist opens the payment-verification queue.
2. Dashboard calls `GET /api/v1/admin/payments?status=submitted`.
3. Artist independently checks the bank/UPI account statement or payment provider.
4. Artist selects verify or reject.
5. Verify action calls `POST /api/v1/admin/payments/:paymentId/verify`.
6. Backend validates payment belongs to the booking's current active quotation, amount received is sufficient, and booking is in `payment_verification`.
7. Backend transaction updates payment to `verified`, records verified amount and timestamp, and changes booking to `confirmed`.
8. Backend records confirmation timestamp.
9. Customer receives confirmation through the configured notification channel or verified booking page.

A screenshot or customer claim is never sufficient evidence to confirm a booking.

## 8. Payment claim rejected

1. Artist finds that no matching payment was received or the amount/reference is incorrect.
2. Artist calls `POST /api/v1/admin/payments/:paymentId/reject`.
3. Backend records rejection reason and changes payment status to `rejected`.
4. Backend returns booking to `awaiting_advance` only if the active quote is still valid; otherwise it expires the booking.
5. Customer is informed that payment could not be verified and is given the next action.

## 9. Quote expiry flow

1. Quote expiry worker runs every minute.
2. Worker finds bookings with status `awaiting_advance` and an expired current quotation deadline.
3. Worker locks each booking and rechecks current quote and payment state.
4. Worker changes eligible booking status to `expired`.
5. The active reservation interval is released.
6. Customer can submit a new booking request if they still want the service.

A booking already in `payment_verification` is not automatically expired without a deliberate policy for claims submitted before the deadline. The implementation must preserve and review those claims rather than silently release the slot.

## 10. Artist availability flow

1. Artist opens calendar.
2. Dashboard calls `GET /api/v1/admin/availability`.
3. Artist creates an available or unavailable time range.
4. Frontend calls `POST /api/v1/admin/availability`.
5. Backend rejects invalid ranges and prevents conflicting edits that would invalidate an active reservation.
6. Artist may update or delete a slot only when doing so does not violate active bookings.
7. Public availability endpoint returns only bookable windows, not internal notes or private reasons.

## 11. Portfolio management flow

1. Artist opens portfolio manager.
2. Artist requests a short-lived upload authorization from `POST /api/v1/admin/content/upload-intents`.
3. Browser uploads file directly to configured object storage using the signed upload details.
4. Browser sends uploaded object metadata to `POST /api/v1/admin/content`.
5. Backend verifies the upload object and records a `content_items` row.
6. Artist records consent status and chooses whether to publish.
7. Public API returns only published content with consent.

## 12. Customer history access

1. Customer enters their phone number on the booking lookup screen.
2. Backend sends OTP using `POST /api/v1/auth/otp/request`.
3. Customer enters OTP using `POST /api/v1/auth/otp/verify`.
4. Backend issues a short-lived, scoped customer session.
5. Customer requests `GET /api/v1/customer/bookings`.
6. Backend returns only bookings linked to the verified phone/customer identity.
7. Customer cannot view another person's booking by changing a booking ID in the URL.

## 13. State transition summary

| Current state | Action | Next state |
|---|---|---|
| requested | Artist issues quotation successfully | awaiting_advance |
| requested | Artist rejects | rejected |
| requested | Customer/artist cancels | cancelled |
| awaiting_advance | Customer submits valid payment claim | payment_verification |
| awaiting_advance | Quote deadline passes without claim | expired |
| payment_verification | Artist verifies sufficient advance | confirmed |
| payment_verification | Artist rejects claim; quote remains valid | awaiting_advance |
| payment_verification | Artist rejects claim; quote expired | expired |
| confirmed | Artist marks service delivered | completed |
| eligible non-terminal state | Cancellation accepted | cancelled |

The API must reject every transition not explicitly listed here.
