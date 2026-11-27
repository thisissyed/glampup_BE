import { pool } from "../config/database.js";
import { NotFoundError } from "../utils/errors.js";

export interface PublicBusinessProfile {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  phone: string;
  email: string;
  serviceAreaLabel: string;
  travelFeePolicy: Record<string, unknown>;
  upiId: string;
  upiQrUrl: string | null;
  cancellationPolicy: string;
}

export class BusinessRepository {
  async getPublicProfile(businessId = "00000000-0000-0000-0000-000000000001"): Promise<PublicBusinessProfile> {
    const query = `
      SELECT 
        b.id,
        b.name,
        b.slug,
        s.timezone,
        s.phone,
        s.email,
        s.service_area_label,
        s.travel_fee_policy,
        s.upi_id,
        s.upi_qr_url,
        s.cancellation_policy
      FROM businesses b
      JOIN business_settings s ON b.id = s.business_id
      WHERE b.id = $1 AND b.is_active = true
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [businessId]);
    if (rows.length === 0) {
      throw new NotFoundError("Business profile not found or inactive.");
    }

    const row = rows[0];
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      timezone: row.timezone,
      phone: row.phone,
      email: row.email,
      serviceAreaLabel: row.service_area_label,
      travelFeePolicy: row.travel_fee_policy,
      upiId: row.upi_id,
      upiQrUrl: row.upi_qr_url,
      cancellationPolicy: row.cancellation_policy,
    };
  }
}

export const businessRepository = new BusinessRepository();
