import { pool } from "../config/database.js";
import { AvailabilitySlotEntity } from "../types/index.js";

export class AvailabilityRepository {
  async findPublicSlotsInRange(
    businessId: string,
    from: Date,
    to: Date
  ): Promise<Pick<AvailabilitySlotEntity, "startsAt" | "endsAt" | "status">[]> {
    const query = `
      SELECT 
        starts_at,
        ends_at,
        status
      FROM availability_slots
      WHERE business_id = $1 
        AND ends_at > $2 
        AND starts_at < $3
      ORDER BY starts_at ASC;
    `;

    const { rows } = await pool.query(query, [businessId, from, to]);
    return rows.map((row) => ({
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
    }));
  }

  async findSlotsInRange(
    businessId: string,
    from: Date,
    to: Date
  ): Promise<AvailabilitySlotEntity[]> {
    const query = `
      SELECT 
        id,
        business_id,
        starts_at,
        ends_at,
        status,
        note,
        created_at,
        updated_at
      FROM availability_slots
      WHERE business_id = $1 
        AND ends_at > $2 
        AND starts_at < $3
      ORDER BY starts_at ASC;
    `;

    const { rows } = await pool.query(query, [businessId, from, to]);
    return rows.map((row) => ({
      id: row.id,
      businessId: row.business_id,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      note: row.note,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async findActiveReservedRanges(
    businessId: string,
    from: Date,
    to: Date
  ): Promise<{ startsAt: Date; endsAt: Date }[]> {
    const query = `
      SELECT 
        lower(reserved_range) as starts_at,
        upper(reserved_range) as ends_at
      FROM bookings
      WHERE business_id = $1
        AND status IN ('awaiting_advance', 'payment_verification', 'confirmed')
        AND reserved_range && tstzrange($2, $3, '[)')
      ORDER BY starts_at ASC;
    `;

    const { rows } = await pool.query(query, [businessId, from, to]);
    return rows.map((row) => ({
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
    }));
  }
}

export const availabilityRepository = new AvailabilityRepository();
