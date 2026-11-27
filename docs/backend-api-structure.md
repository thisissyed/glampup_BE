# Glamup With Rumsha — Backend API Structure

**Version:** 1.0  
**Runtime:** Node.js + TypeScript + Express 5  
**Base path:** `/api/v1`  
**Transport:** HTTPS, JSON  
**Authentication:** Owner session for admin routes; OTP/equivalent verified customer session for customer-private routes

## 1. API conventions

### Base URL
- Local: `http://localhost:4000/api/v1`
- Production: `https://<api-host>/api/v1`

### Headers
- `Content-Type: application/json` for JSON requests.
- `Accept: application/json`.
- `Idempotency-Key: <UUID>` for booking creation and other retry-sensitive writes.
- Browser session cookies are HTTP-only and sent with credentials where applicable.

### Success response
```json
{
  "data": {
    "id": "resource-uuid"
  },
  "meta": {}
}
```

### Error response
```json
{
  "error": {
    "code": "SLOT_CONFLICT",
    "message": "The selected time is no longer available.",
    "details": []
  },
  "requestId": "request-uuid"
}
```

### Pagination
List endpoints use:
- `page` default `1`.
- `limit` default `20`, maximum `100`.
- Response `meta`: `page`, `limit`, `total`.

### Timestamp and money formats
- API timestamps use ISO 8601 with timezone offset or `Z`.
- Business-local display timezone is `Asia/Kolkata`.
- Money values are decimal strings, for example `"12500.00"`, not JavaScript floating-point numbers.

## 2. Route inventory

### Public routes

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/health` | API and DB health | None |
| GET | `/public/business` | Public business profile/settings | None |
| GET | `/public/services` | Active services | None |
| GET | `/public/services/:serviceId` | Active service details | None |
| GET | `/public/portfolio` | Published and consented portfolio | None |
| GET | `/public/availability` | Public bookable time windows | None |
| POST | `/bookings` | Create guest booking request | None, rate-limited |
| GET | `/bookings/:bookingId/status` | Minimal status through booking access token | Booking token |
| POST | `/bookings/:bookingId/payment-claims` | Submit advance payment claim | Booking token or verified customer session |

### Customer verification routes

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/auth/otp/request` | Send OTP to phone | None, rate-limited |
| POST | `/auth/otp/verify` | Verify OTP and issue scoped session | OTP challenge |
| POST | `/auth/logout` | End customer session | Customer session |
| GET | `/customer/bookings` | List verified customer's bookings | Customer session |
| GET | `/customer/bookings/:bookingId` | View own booking and active quote | Customer session |

### Admin routes

Every `/admin` route requires `requireAdmin` middleware.

| Method | Path | Purpose |
|---|---|---|
| POST | `/admin/auth/login` | Owner login |
| POST | `/admin/auth/logout` | Owner logout |
| GET | `/admin/auth/session` | Current owner session |
| GET | `/admin/bookings` | List/filter bookings |
| GET | `/admin/bookings/:bookingId` | Booking detail |
| POST | `/admin/bookings/:bookingId/quotations` | Issue quotation |
| POST | `/admin/bookings/:bookingId/reject` | Reject request |
| POST | `/admin/bookings/:bookingId/cancel` | Cancel booking |
| POST | `/admin/bookings/:bookingId/complete` | Mark confirmed booking completed |
| GET | `/admin/payments` | List/filter payment claims |
| GET | `/admin/payments/:paymentId` | Payment detail |
| POST | `/admin/payments/:paymentId/verify` | Verify received payment |
| POST | `/admin/payments/:paymentId/reject` | Reject payment claim |
| GET | `/admin/availability` | List calendar slots |
| POST | `/admin/availability` | Create availability slot |
| PATCH | `/admin/availability/:slotId` | Update slot |
| DELETE | `/admin/availability/:slotId` | Delete slot |
| GET | `/admin/services` | List all services |
| POST | `/admin/services` | Create service |
| PATCH | `/admin/services/:serviceId` | Update/deactivate service |
| GET | `/admin/customers` | Search customer records |
| GET | `/admin/customers/:customerId` | Customer detail and history |
| POST | `/admin/content/upload-intents` | Create short-lived storage upload authorization |
| GET | `/admin/content` | List content including unpublished |
| POST | `/admin/content` | Save uploaded media metadata |
| PATCH | `/admin/content/:contentId` | Update content metadata |
| POST | `/admin/content/:contentId/publish` | Publish if consent is recorded |
| POST | `/admin/content/:contentId/unpublish` | Unpublish content |
| DELETE | `/admin/content/:contentId` | Remove content metadata/object under defined cleanup policy |
| GET | `/admin/settings` | Read business settings |
| PATCH | `/admin/settings` | Update business settings |

## 3. Request and response contracts

### 3.1 Create guest booking

`POST /bookings`

Request:
```json
{
  "serviceId": "uuid",
  "eventStartsAt": "2027-02-14T09:00:00+05:30",
  "customer": {
    "fullName": "Customer Name",
    "phone": "+919876543210",
    "email": "customer@example.com"
  },
  "eventAddress": {
    "line1": "House / building",
    "line2": "Area",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postalCode": "560001",
    "landmark": "Near landmark"
  },
  "peopleCount": 1,
  "notes": "Event details and preferences"
}
```

Response `201`:
```json
{
  "data": {
    "bookingId": "uuid",
    "bookingReference": "GLM-XXXXXXXX",
    "status": "requested",
    "message": "Request received. It is not confirmed yet.",
    "accessToken": "one-time-returned-high-entropy-token"
  }
}
```

Rules:
- `serviceId` must identify an active service.
- Event start must be in the future.
- Phone is normalized to E.164.
- Customer find/create and booking insert are atomic.
- Response must not include internal customer notes.
- Access token is stored hashed and returned only once.

### 3.2 Get public availability

`GET /public/availability?from=2027-02-01T00:00:00+05:30&to=2027-02-08T00:00:00+05:30&serviceId=uuid`

Response:
```json
{
  "data": {
    "timezone": "Asia/Kolkata",
    "slots": [
      {
        "startsAt": "2027-02-03T09:00:00+05:30",
        "endsAt": "2027-02-03T17:00:00+05:30"
      }
    ]
  }
}
```

The endpoint returns only windows that can accommodate the service duration and buffers. It does not reveal unavailable-slot notes or private reasons.

### 3.3 Issue quotation

`POST /admin/bookings/:bookingId/quotations`

Request:
```json
{
  "quotedTotal": "15000.00",
  "travelFee": "1000.00",
  "advanceRequired": "5000.00",
  "paymentDeadline": "2027-02-01T18:00:00+05:30",
  "cancellationPolicySnapshot": "The booking is confirmed only after advance receipt is verified."
}
```

Response `201`:
```json
{
  "data": {
    "bookingId": "uuid",
    "quotationRevisionId": "uuid",
    "revisionNumber": 1,
    "status": "awaiting_advance",
    "quotedTotal": "15000.00",
    "travelFee": "1000.00",
    "advanceRequired": "5000.00",
    "balanceDue": "10000.00",
    "paymentDeadline": "2027-02-01T18:00:00+05:30"
  }
}
```

Rules:
- Only `requested` bookings may receive the first quote.
- Deadline must be in the future.
- `quotedTotal > 0`.
- `travelFee >= 0`.
- `0 < advanceRequired <= quotedTotal`.
- `balanceDue = quotedTotal - advanceRequired`.
- Quote insertion, current quote update, availability validation and booking status update are one transaction.
- A database exclusion violation maps to `409 SLOT_CONFLICT`.

### 3.4 Submit payment claim

`POST /bookings/:bookingId/payment-claims`

Request:
```json
{
  "quotationRevisionId": "uuid",
  "paymentPurpose": "advance",
  "claimedAmount": "5000.00",
  "paymentMethod": "upi",
  "transactionReference": "UPI-REFERENCE"
}
```

Response `201`:
```json
{
  "data": {
    "paymentId": "uuid",
    "paymentStatus": "submitted",
    "bookingStatus": "payment_verification",
    "message": "Payment submitted for verification. Booking is not confirmed yet."
  }
}
```

Rules:
- Booking must be `awaiting_advance`.
- Quote must be current and unexpired.
- Claim amount must satisfy the advance requirement.
- Claim does not confirm booking.
- Payment row insert and booking status update are atomic.

### 3.5 Verify payment

`POST /admin/payments/:paymentId/verify`

Request:
```json
{
  "verifiedAmount": "5000.00",
  "verificationNotes": "Matched against UPI bank statement."
}
```

Response:
```json
{
  "data": {
    "paymentId": "uuid",
    "paymentStatus": "verified",
    "bookingId": "uuid",
    "bookingStatus": "confirmed",
    "confirmedAt": "2027-02-01T12:35:00+05:30"
  }
}
```

Rules:
- Authenticated artist only.
- Payment must be `submitted`.
- Booking must be `payment_verification`.
- Verified amount must meet or exceed current quotation advance.
- Payment and booking update in one transaction.
- Never trust a customer-provided `verifiedAmount`.

### 3.6 Reject payment claim

`POST /admin/payments/:paymentId/reject`

Request:
```json
{
  "reason": "No matching transaction was received."
}
```

The service marks payment `rejected`. If the current quote deadline remains valid, booking returns to `awaiting_advance`; otherwise booking becomes `expired`. Both changes occur in one transaction.

### 3.7 Create availability slot

`POST /admin/availability`

Request:
```json
{
  "startsAt": "2027-02-03T09:00:00+05:30",
  "endsAt": "2027-02-03T17:00:00+05:30",
  "status": "available",
  "note": "Available for appointments"
}
```

Validation:
- End must be later than start.
- Status must be `available` or `unavailable`.
- The operation cannot invalidate active bookings.
- Public response omits `note`.

### 3.8 Create upload intent

`POST /admin/content/upload-intents`

Request:
```json
{
  "fileName": "bridal-look.mp4",
  "mimeType": "video/mp4",
  "fileSizeBytes": 734003200
}
```

Response:
```json
{
  "data": {
    "uploadUrl": "provider-signed-upload-url",
    "objectKey": "portfolio/generated-object-key",
    "expiresAt": "2027-02-01T12:15:00+05:30",
    "requiredHeaders": {}
  }
}
```

The browser uploads directly to storage. It does not send the media binary through the Node API. The backend validates object ownership and metadata before creating `content_items`.

## 4. Error code catalogue

| HTTP | Code | Meaning |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | Request fields invalid |
| 401 | `UNAUTHENTICATED` | Session/token missing or invalid |
| 403 | `FORBIDDEN` | Authenticated principal lacks permission |
| 404 | `NOT_FOUND` | Resource not found or not visible |
| 409 | `CONFLICT` | Duplicate or conflicting operation |
| 409 | `SLOT_CONFLICT` | Active booking overlap or unavailable interval |
| 409 | `INVALID_STATE_TRANSITION` | Operation not valid for current status |
| 409 | `QUOTE_EXPIRED` | Payment deadline has passed |
| 429 | `RATE_LIMITED` | Request rate exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 503 | `DEPENDENCY_UNAVAILABLE` | Database or required provider unavailable |

## 5. Express route assembly

```ts
// src/routes/v1/index.ts
import { Router } from "express";
import publicRoutes from "./public.routes.js";
import bookingRoutes from "./booking.routes.js";
import authRoutes from "./auth.routes.js";
import customerRoutes from "./customer.routes.js";
import adminBookingRoutes from "./admin-booking.routes.js";
import adminPaymentRoutes from "./admin-payment.routes.js";
import adminAvailabilityRoutes from "./admin-availability.routes.js";
import adminServiceRoutes from "./admin-service.routes.js";
import adminContentRoutes from "./admin-content.routes.js";
import adminSettingsRoutes from "./admin-settings.routes.js";

const router = Router();

router.use("/public", publicRoutes);
router.use("/bookings", bookingRoutes);
router.use("/auth", authRoutes);
router.use("/customer", customerRoutes);
router.use("/admin/bookings", adminBookingRoutes);
router.use("/admin/payments", adminPaymentRoutes);
router.use("/admin/availability", adminAvailabilityRoutes);
router.use("/admin/services", adminServiceRoutes);
router.use("/admin/content", adminContentRoutes);
router.use("/admin/settings", adminSettingsRoutes);

export default router;
```

Admin authentication must be mounted as router-level middleware for every `/admin` router, including admin auth/session routes where appropriate. Login is the only admin endpoint that is intentionally unauthenticated; it must have strict rate limiting.

## 6. Endpoint implementation ownership

| Feature | Controller | Service | Repository |
|---|---|---|---|
| Guest booking | `booking.controller.ts` | `booking.service.ts` | `customer.repository.ts`, `booking.repository.ts` |
| Quote issue | `admin-booking.controller.ts` | `quotation.service.ts`, `availability.service.ts` | `booking.repository.ts`, `quotation.repository.ts`, `availability.repository.ts` |
| Payment claim | `booking.controller.ts` | `payment.service.ts` | `payment.repository.ts`, `booking.repository.ts` |
| Payment verify | `admin-payment.controller.ts` | `payment-verification.service.ts` | `payment.repository.ts`, `booking.repository.ts` |
| Expiry | none | `quotation-expiry.service.ts` | `booking.repository.ts`, `quotation.repository.ts` |
| Portfolio upload | `admin-content.controller.ts` | `content.service.ts` | `content.repository.ts` |
| Public services | `public.controller.ts` | `catalogue.service.ts` | `service.repository.ts` |

## 7. API security acceptance criteria

- Every admin endpoint is protected server-side.
- Customer-private endpoints require a verified customer session or booking access token.
- Booking access tokens are random, high entropy, stored as hashes, scoped to one booking and expiry-limited.
- OTP send/verify endpoints are rate-limited by phone and IP.
- Payment claim endpoint is rate-limited.
- CORS allows only the configured frontend origin.
- No endpoint returns `internal_notes`, session secrets, OTP values, database errors or storage credentials.
