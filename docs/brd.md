# Glamup With Rumsha — Business Requirements Document (BRD)

**Version:** 1.0  
**Business owner:** Rumsha  
**Product sponsor:** Business owner/family  
**Release:** MVP

## 1. Business overview

Glamup With Rumsha is a makeup service business operated by an independent makeup artist. The artist currently travels to the customer's requested location. The business does not operate from a dedicated studio in this release.

The digital product will provide a professional public presence and a controlled booking process. It will reduce manual coordination while preserving the artist's authority over accepting bookings, setting prices, defining payment deadlines and verifying payments.

## 2. Business problem

The business needs a central place to:
- Present services and portfolio work.
- Receive structured booking enquiries.
- Review event date, time, location and customer requirements.
- Quote each booking based on its actual requirements.
- Require an advance before confirming a booking.
- Avoid accepting overlapping appointments.
- Track customer and booking history.
- Manage portfolio media and customer consent.

Informal chat-based coordination can result in missing details, unclear booking status, uncertain payment deadlines and calendar conflicts.

## 3. Business objectives

| ID | Objective | Measure |
|---|---|---|
| BO-01 | Establish a professional online presence | Public service and portfolio pages available |
| BO-02 | Capture complete booking enquiries | Every request stores required customer/event details |
| BO-03 | Keep acceptance under artist control | No request becomes confirmed automatically |
| BO-04 | Protect appointment time | No two active reservations overlap |
| BO-05 | Make advance payment mandatory | Confirmed bookings have a verified sufficient advance |
| BO-06 | Make payment status auditable | Claims and verified receipts are distinguishable |
| BO-07 | Retain customer history | Repeat customers can be recognized by verified phone identity |
| BO-08 | Support a travel-only service model | Booking captures customer address; no studio option appears |

## 4. Stakeholders

| Stakeholder | Interest |
|---|---|
| Artist/owner | Control of schedule, pricing, acceptance, payment and content |
| Customer | Clear services, simple guest booking, transparent quotation and confirmation |
| Website operator/developer | Reliable and maintainable system |
| Payment provider/bank/UPI app | External payment execution; not the source of booking confirmation unless independently verified |

## 5. Business scope

### In scope
- Public business information.
- Service catalogue.
- Portfolio display.
- Guest booking request.
- Manual artist review.
- Per-booking quotation and payment deadline.
- Mandatory advance.
- Manual payment verification.
- Manual availability calendar.
- Customer and booking records.
- External media storage.
- OTP/equivalent verification for customer history access.

### Out of scope
- Studio booking.
- Multiple artists or staff.
- Customer accounts/passwords.
- Automated payment reconciliation at launch.
- Customer self-approval or automatic booking confirmation.
- Multi-business SaaS functionality.
- Advanced marketing, loyalty and analytics.

## 6. Business process

1. Customer browses services and portfolio.
2. Customer submits a booking request without registering.
3. Artist reviews the request.
4. Artist rejects the request or sends a quotation.
5. Quotation includes total, travel fee, advance and an individually chosen deadline.
6. Issuing the quotation reserves the time interval.
7. Customer pays the advance externally and submits a payment claim.
8. Artist independently verifies receipt.
9. Booking becomes confirmed only after verification.
10. Artist completes the service and marks the booking completed.

## 7. Business policies

- The artist retains final approval authority.
- A booking request is not a reservation.
- A quotation is not confirmation.
- Every confirmed booking requires an advance.
- Payment proof submitted by the customer is not proof of receipt.
- The artist chooses each quotation's payment deadline.
- An unpaid quotation expires according to its deadline.
- The artist travels to the customer's location in the MVP.
- Published identifiable client media requires consent.
- Historical booking prices and service terms must not change when catalogue values change.

## 8. Business risks and controls

| Risk | Business impact | Control |
|---|---|---|
| Overlapping appointments | Missed or delayed service | Database exclusion constraint and transactional checks |
| Fake payment screenshot | Unpaid booking treated as confirmed | Manual independent verification |
| Customer abandons quotation | Calendar blocked indefinitely | Per-quote deadline and expiry worker |
| Wrong customer sees booking | Privacy breach | OTP/equivalent verification |
| Service price changes affect old booking | Disputes | Snapshot service and quote values |
| Client media published without consent | Privacy/reputation risk | Consent required for publication |
| Storage costs increase due to large videos | Operating cost | External storage/CDN, file limits and upload policy |

## 9. Success criteria

The MVP is successful when:
- Customers can discover services and submit a complete request.
- The artist can process a request from enquiry through confirmation.
- No booking is confirmed without verified advance.
- The calendar prevents overlapping active reservations.
- The artist can manage availability and portfolio content.
- Customer data and booking history are not publicly exposed.
- The owner can operate the booking workflow without needing a developer for routine actions.

## 10. Future opportunities (not MVP commitments)

- Studio appointments if the business establishes a studio.
- Multiple artists/staff and resource calendars.
- Payment gateway integration and verified webhooks.
- Automated customer notifications.
- Customer self-service rescheduling requests.
- Reviews, offers, referrals and analytics.
- Additional business locations or brands.

These opportunities must not add complexity to the MVP until a concrete business need exists.
