import { Request, Response, NextFunction } from "express";
import { pool } from "../config/database.js";
import { z } from "zod";
import { ValidationError, NotFoundError, ConflictError } from "../utils/errors.js";

const slotSchema = z
  .object({
    startsAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
    endsAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
    status: z.enum(["available", "unavailable"]),
    note: z.string().max(500).optional(),
  })
  .refine(
    (data) => new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime(),
    { message: "endsAt must be later than startsAt", path: ["endsAt"] }
  );

export class AdminAvailabilityController {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  async listSlots(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { from, to } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 86400000);
      const toDate = to ? new Date(to as string) : new Date(Date.now() + 60 * 86400000);

      const query = `
        SELECT *
        FROM availability_slots
        WHERE business_id = $1 AND ends_at > $2 AND starts_at < $3
        ORDER BY starts_at ASC;
      `;
      const { rows } = await pool.query(query, [this.businessId, fromDate, toDate]);

      res.json({
        data: rows,
        meta: { total: rows.length },
      });
    } catch (err) {
      next(err);
    }
  }

  async createSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = slotSchema.parse(req.body);
      const startsAt = new Date(input.startsAt);
      const endsAt = new Date(input.endsAt);

      // Check if marking unavailable would conflict with an active booking
      if (input.status === "unavailable") {
        const conflictQuery = `
          SELECT id FROM bookings
          WHERE business_id = $1
            AND status IN ('awaiting_advance', 'payment_verification', 'confirmed')
            AND reserved_range && tstzrange($2, $3, '[)');
        `;
        const { rows } = await pool.query(conflictQuery, [this.businessId, startsAt, endsAt]);
        if (rows.length > 0) {
          throw new ConflictError(
            "Cannot create unavailable slot: conflicts with an active booking reservation."
          );
        }
      }

      const query = `
        INSERT INTO availability_slots (business_id, starts_at, ends_at, status, note)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *;
      `;
      const { rows } = await pool.query(query, [
        this.businessId,
        startsAt,
        endsAt,
        input.status,
        input.note || null,
      ]);

      res.status(201).json({
        data: rows[0],
        meta: { message: "Availability slot created." },
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slotId } = req.params;
      const id = Array.isArray(slotId) ? slotId[0] : slotId;

      const query = `
        DELETE FROM availability_slots
        WHERE id = $1 AND business_id = $2
        RETURNING *;
      `;
      const { rows } = await pool.query(query, [id, this.businessId]);
      if (rows.length === 0) {
        throw new NotFoundError(`Availability slot '${id}' not found.`);
      }

      res.json({
        data: { id, deleted: true },
        meta: { message: "Availability slot deleted." },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const adminAvailabilityController = new AdminAvailabilityController();
