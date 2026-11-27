import { Request, Response, NextFunction } from "express";
import { paymentRepository } from "../repositories/payment.repository.js";
import { paymentVerificationService } from "../services/payment-verification.service.js";
import { verifyPaymentSchema, rejectPaymentSchema } from "../validators/payment.validator.js";
import { PaymentStatus } from "../types/index.js";
import { NotFoundError } from "../utils/errors.js";

export class AdminPaymentController {
  async listPayments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status, page, limit } = req.query;

      const result = await paymentRepository.listPayments({
        status: typeof status === "string" ? (status as PaymentStatus) : undefined,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      res.json({
        data: result.payments,
        meta: {
          total: result.total,
          page: page ? Number(page) : 1,
          limit: limit ? Number(limit) : 20,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getPaymentDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { paymentId } = req.params;
      const id = Array.isArray(paymentId) ? paymentId[0] : paymentId;

      const payment = await paymentRepository.findById(id);
      if (!payment) {
        throw new NotFoundError(`Payment with ID '${id}' was not found.`);
      }

      res.json({
        data: payment,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { paymentId } = req.params;
      const id = Array.isArray(paymentId) ? paymentId[0] : paymentId;

      const validatedInput = verifyPaymentSchema.parse(req.body);
      const result = await paymentVerificationService.verifyAdvancePayment(id, validatedInput);

      res.json({
        data: result,
        meta: {
          message: "Payment verified successfully. Booking is now confirmed.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async rejectPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { paymentId } = req.params;
      const id = Array.isArray(paymentId) ? paymentId[0] : paymentId;

      const validatedInput = rejectPaymentSchema.parse(req.body);
      const result = await paymentVerificationService.rejectPaymentClaim(id, validatedInput);

      res.json({
        data: result,
        meta: {
          message: "Payment claim rejected.",
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const adminPaymentController = new AdminPaymentController();
