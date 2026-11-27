# Glamup With Rumsha — Functional Requirements Document (FRD)

**Version:** 1.0  
**Release:** MVP  
**Primary users:** Guest customers and the artist/owner

## 1. Objective

Deliver a usable booking and business-management system for an independent makeup artist who travels to customers. The system must let customers request appointments without registering, while giving the artist control over availability, quotations, advance verification and portfolio publication.

## 2. Functional requirements

Priority definitions: **P0** = required for launch; **P1** = useful but may follow launch; **Out of scope** = not part of this release.

### 2.1 Public website data

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-PUB-01 | API returns business public details | P0 | Name, contact, service area and configured public information are returned |
| FR-PUB-02 | API lists active services | P0 | Inactive services are excluded |
| FR-PUB-03 | API lists published portfolio content | P0 | Only published items with consent are returned |
| FR-PUB-04 | API returns bookable availability | P0 | Private notes and unavailable reasons are not exposed |
| FR-PUB-05 | API provides service details | P0 | Duration and indicative base price are included |

### 2.2 Guest booking

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-BKG-01 | Guest can submit booking without an account | P0 | No customer registration/password step exists |
| FR-BKG-02 | Booking captures customer name and phone | P0 | Required fields are validated |
| FR-BKG-03 | Booking captures optional email | P0 | Empty email is accepted |
| FR-BKG-04 | Booking captures event date, time and address | P0 | Invalid/past event time is rejected |
| FR-BKG-05 | Booking captures service, people count and notes | P0 | Selected active service is stored |
| FR-BKG-06 | Backend finds or creates customer | P0 | Customer is matched by business and normalized E.164 phone |
| FR-BKG-07 | Backend snapshots service terms | P0 | Later service edits do not change the booking snapshot |
| FR-BKG-08 | Booking begins in `requested` | P0 | Response clearly states request is not confirmed |
| FR-BKG-09 | Duplicate submission is controlled | P1 | Idempotency key prevents accidental duplicate creation |

### 2.3 Artist dashboard and booking management

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-ADM-01 | Artist can authenticate | P0 | Unauthenticated requests cannot access admin API |
| FR-ADM-02 | Artist can list/filter bookings | P0 | Filter by status and event date |
| FR-ADM-03 | Artist can view booking details | P0 | Includes customer, service snapshot, address and notes |
| FR-ADM-04 | Artist can reject a request | P0 | Only `requested` bookings can be rejected |
| FR-ADM-05 | Artist can issue quotation | P0 | Amounts and deadline are validated |
| FR-ADM-06 | Artist can view booking/payment history | P0 | Payment claims and verification status are visible |
| FR-ADM-07 | Artist can mark confirmed booking completed | P0 | Only `confirmed` can become `completed` |
| FR-ADM-08 | Artist can cancel eligible booking | P0 | Cancellation preserves historical records |

### 2.4 Quotation and advance

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-QUO-01 | Artist sets quotation total | P0 | Positive numeric amount |
| FR-QUO-02 | Artist sets travel fee | P0 | Zero or positive amount |
| FR-QUO-03 | Artist sets mandatory advance | P0 | Greater than zero and no greater than total |
| FR-QUO-04 | Artist sets individual payment deadline | P0 | Deadline is in the future |
| FR-QUO-05 | Quotation revision is immutable | P0 | API cannot edit/delete a saved revision |
| FR-QUO-06 | Issued quote reserves time | P0 | Booking becomes `awaiting_advance` and overlap is prevented |
| FR-QUO-07 | Customer can view active quote | P0 | Only through valid booking access |
| FR-QUO-08 | Expired quote releases slot | P0 | Worker marks eligible booking `expired` |

### 2.5 Payment

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-PAY-01 | Customer can submit payment claim | P0 | Claim amount and method are validated |
| FR-PAY-02 | Customer can submit transaction reference | P0 | Reference is stored with the payment |
| FR-PAY-03 | Payment claim does not confirm booking | P0 | Booking moves to `payment_verification` |
| FR-PAY-04 | Artist can list submitted claims | P0 | Verification queue displays claims |
| FR-PAY-05 | Artist can verify received advance | P0 | Verified amount and timestamp are recorded |
| FR-PAY-06 | Successful verification confirms booking | P0 | Payment and booking update atomically |
| FR-PAY-07 | Artist can reject a claim | P0 | Reason is stored; booking returns to valid quote state or expires |
| FR-PAY-08 | Payment records preserve quote relationship | P0 | Payment revision must belong to the same booking |

### 2.6 Availability

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-AVL-01 | Artist can create available slots | P0 | Valid time range is stored |
| FR-AVL-02 | Artist can create unavailable slots | P0 | Unavailable range blocks public booking |
| FR-AVL-03 | Artist can edit/delete slots | P0 | Changes cannot invalidate active reservations |
| FR-AVL-04 | Public can view bookable slots | P0 | No private notes are returned |
| FR-AVL-05 | Concurrent overlapping reservations are prevented | P0 | Database rejects conflicting active ranges |

### 2.7 Portfolio and settings

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| FR-CNT-01 | Artist can obtain upload authorization | P0 | Authorization is short-lived and object-scoped |
| FR-CNT-02 | Artist can save media metadata | P0 | URL and MIME metadata stored in `content_items` |
| FR-CNT-03 | Artist can publish/unpublish content | P0 | Public listing respects publication and consent |
| FR-CNT-04 | Artist can record consent | P0 | Published identifiable content requires consent |
| FR-SET-01 | Artist can update public business settings | P0 | Timezone, contact, service area and UPI details persist |
| FR-SET-02 | Artist can update cancellation policy | P0 | New quote snapshots policy text at issuance |

## 3. Non-functional requirements

| ID | Requirement | Acceptance condition |
|---|---|---|
| NFR-01 | Security | All admin routes authenticated and authorized server-side |
| NFR-02 | Privacy | Customer history requires verified access |
| NFR-03 | Data integrity | Transactions protect quote/payment state changes |
| NFR-04 | Concurrency | Active overlapping reservations cannot both commit |
| NFR-05 | Performance | Ordinary API responses target under 500 ms at normal MVP load, excluding external OTP/storage operations |
| NFR-06 | Availability | API returns controlled errors when DB/provider is unavailable |
| NFR-07 | Maintainability | Route/controller/service/repository layers are separated |
| NFR-08 | Observability | Structured logs include request ID and operation outcome |
| NFR-09 | Media scalability | Large videos upload directly to object storage |
| NFR-10 | Data protection | Backups and restore procedure exist before launch |

## 4. MVP exclusions

- Customer account registration and password reset.
- Customer-facing rescheduling without artist review.
- Multi-artist/staff calendar.
- Studio location selection.
- Automatic UPI/bank reconciliation.
- Full payment gateway checkout and webhooks.
- Loyalty points, coupons, reviews and referral program.
- Chat/messaging inbox.
- Recurring availability rules.
- Advanced analytics and marketing automation.

## 5. Release acceptance checklist

The MVP is functionally ready when:
1. A guest can submit a valid booking request.
2. Artist can view and reject a request.
3. Artist can issue a quotation with an individual deadline.
4. Quotation issuance reserves the interval and prevents overlap.
5. Customer can submit an advance payment claim.
6. Artist can verify/reject the claim.
7. Booking confirms only after verified sufficient advance.
8. Expired unpaid quotes release the slot.
9. Artist can manage availability.
10. Artist can manage published portfolio media with consent.
11. Customer booking history is protected by OTP/equivalent verification.
12. No admin endpoint is accessible without server-side authorization.
