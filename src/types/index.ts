export type BookingStatus =
  | "requested"
  | "awaiting_advance"
  | "payment_verification"
  | "confirmed"
  | "rejected"
  | "cancelled"
  | "expired"
  | "completed";

export type PaymentStatus =
  | "pending"
  | "submitted"
  | "verified"
  | "rejected"
  | "refunded"
  | "partially_refunded";

export type PaymentMethod =
  | "upi"
  | "cash"
  | "bank_transfer"
  | "razorpay"
  | "other";

export type PaymentPurpose = "advance" | "balance" | "refund";

export type AvailabilityStatus = "available" | "unavailable";

export interface ApiResponse<T = unknown> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
  requestId: string;
}

export interface BusinessEntity {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface BusinessSettingsEntity {
  businessId: string;
  timezone: string;
  phone: string;
  email: string;
  serviceAreaLabel: string;
  travelFeePolicy: Record<string, unknown>;
  upiId: string;
  upiQrUrl: string | null;
  cancellationPolicy: string;
  verificationReminderHours: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceEntity {
  id: string;
  businessId: string;
  name: string;
  description: string;
  durationMinutes: number;
  basePrice: string;
  prepBufferMinutes: number;
  cleanupBufferMinutes: number;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerEntity {
  id: string;
  businessId: string;
  fullName: string;
  phoneE164: string;
  email: string | null;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AvailabilitySlotEntity {
  id: string;
  businessId: string;
  startsAt: Date;
  endsAt: Date;
  status: AvailabilityStatus;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingEntity {
  id: string;
  businessId: string;
  customerId: string;
  serviceId: string;
  status: BookingStatus;
  eventStartsAt: Date;
  eventEndsAt: Date;
  eventAddress: string;
  peopleCount: number;
  customerNotes: string | null;
  serviceNameSnapshot: string;
  serviceDurationMinutesSnapshot: number;
  prepBufferMinutesSnapshot: number;
  travelBufferMinutesSnapshot: number;
  cleanupBufferMinutesSnapshot: number;
  quotedTotal: string | null;
  travelFee: string | null;
  advanceRequired: string | null;
  balanceDue: string | null;
  currency: string;
  cancellationPolicySnapshot: string | null;
  currentQuotationRevisionId: string | null;
  accessTokenHash?: string | null;
  createdAt: Date;
  updatedAt: Date;
  confirmedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
}

export interface QuotationRevisionEntity {
  id: string;
  bookingId: string;
  revisionNumber: number;
  quotedTotal: string;
  travelFee: string;
  advanceRequired: string;
  balanceDue: string;
  currency: string;
  paymentDeadline: Date;
  cancellationPolicySnapshot: string;
  createdAt: Date;
}

export interface PaymentEntity {
  id: string;
  bookingId: string;
  quotationRevisionId: string | null;
  paymentPurpose: PaymentPurpose;
  claimedAmount: string | null;
  verifiedAmount: string | null;
  currency: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  transactionReference: string | null;
  proofUrl: string | null;
  submittedAt: Date | null;
  verifiedAt: Date | null;
  verificationNotes: string | null;
  gatewayPaymentId: string | null;
  gatewayOrderId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ContentItemEntity {
  id: string;
  businessId: string;
  title: string;
  description: string | null;
  category: string;
  mimeType: string;
  publicUrl: string;
  thumbnailUrl: string | null;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  metadata: Record<string, unknown>;
  displayOrder: number;
  isPublished: boolean;
  consentGiven: boolean;
  consentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
