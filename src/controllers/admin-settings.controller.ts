import { Request, Response, NextFunction } from "express";
import { pool } from "../config/database.js";
import { z } from "zod";
import { ValidationError } from "../utils/errors.js";

const updateSettingsSchema = z.object({
  phone: z.string().optional(),
  email: z.string().email().optional(),
  serviceAreaLabel: z.string().optional(),
  travelFeePolicy: z.record(z.unknown()).optional(),
  upiId: z.string().optional(),
  upiQrUrl: z.string().url().optional().or(z.literal("")),
  cancellationPolicy: z.string().optional(),
  verificationReminderHours: z.coerce.number().int().min(1).optional(),
});

export class AdminSettingsController {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  async getSettings(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = `
        SELECT 
          s.*,
          b.name as business_name,
          b.slug as business_slug
        FROM business_settings s
        JOIN businesses b ON s.business_id = b.id
        WHERE s.business_id = $1;
      `;
      const { rows } = await pool.query(query, [this.businessId]);
      res.json({
        data: rows[0],
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = updateSettingsSchema.parse(req.body);

      const updates: string[] = ["updated_at = NOW()"];
      const values: any[] = [this.businessId];
      let idx = 2;

      if (input.phone !== undefined) {
        updates.push(`phone = $${idx++}`);
        values.push(input.phone);
      }
      if (input.email !== undefined) {
        updates.push(`email = $${idx++}`);
        values.push(input.email);
      }
      if (input.serviceAreaLabel !== undefined) {
        updates.push(`service_area_label = $${idx++}`);
        values.push(input.serviceAreaLabel);
      }
      if (input.travelFeePolicy !== undefined) {
        updates.push(`travel_fee_policy = $${idx++}`);
        values.push(JSON.stringify(input.travelFeePolicy));
      }
      if (input.upiId !== undefined) {
        updates.push(`upi_id = $${idx++}`);
        values.push(input.upiId);
      }
      if (input.upiQrUrl !== undefined) {
        updates.push(`upi_qr_url = $${idx++}`);
        values.push(input.upiQrUrl || null);
      }
      if (input.cancellationPolicy !== undefined) {
        updates.push(`cancellation_policy = $${idx++}`);
        values.push(input.cancellationPolicy);
      }
      if (input.verificationReminderHours !== undefined) {
        updates.push(`verification_reminder_hours = $${idx++}`);
        values.push(input.verificationReminderHours);
      }

      if (updates.length === 1) {
        throw new ValidationError("No settings fields provided to update.");
      }

      const query = `
        UPDATE business_settings
        SET ${updates.join(", ")}
        WHERE business_id = $1
        RETURNING *;
      `;

      const { rows } = await pool.query(query, values);
      res.json({
        data: rows[0],
        meta: { message: "Business settings updated." },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const adminSettingsController = new AdminSettingsController();
