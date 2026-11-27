import { z } from "zod";

export const paymentClaimSchema = z.object({
  quotationRevisionId: z.string().uuid().optional(),
  paymentPurpose: z.enum(["advance", "balance", "refund"]).default("advance"),
  claimedAmount: z.union([z.string(), z.number()]).transform((val) => String(val)),
  paymentMethod: z.enum(["upi", "cash", "bank_transfer", "razorpay", "other"]).default("upi"),
  transactionReference: z.string().min(2, "Transaction reference is required.").max(100),
  proofUrl: z.string().url().optional().or(z.literal("")),
});

export const verifyPaymentSchema = z.object({
  verifiedAmount: z.union([z.string(), z.number()]).transform((val) => String(val)),
  verificationNotes: z.string().max(500).optional().default("Verified against bank statement."),
});

export const rejectPaymentSchema = z.object({
  reason: z.string().min(3, "Rejection reason is required."),
});

export type PaymentClaimInput = z.infer<typeof paymentClaimSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>;
