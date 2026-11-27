import { pool } from "../config/database.js";
import { ServiceEntity } from "../types/index.js";

export class ServiceRepository {
  async findActiveServices(businessId = "00000000-0000-0000-0000-000000000001"): Promise<ServiceEntity[]> {
    const query = `
      SELECT 
        id,
        business_id,
        name,
        description,
        duration_minutes,
        base_price,
        prep_buffer_minutes,
        cleanup_buffer_minutes,
        display_order,
        is_active,
        created_at,
        updated_at
      FROM services
      WHERE business_id = $1 AND is_active = true
      ORDER BY display_order ASC, name ASC;
    `;

    const { rows } = await pool.query(query, [businessId]);
    return rows.map(this.mapRowToEntity);
  }

  async findActiveServiceById(id: string, businessId = "00000000-0000-0000-0000-000000000001"): Promise<ServiceEntity | null> {
    const query = `
      SELECT 
        id,
        business_id,
        name,
        description,
        duration_minutes,
        base_price,
        prep_buffer_minutes,
        cleanup_buffer_minutes,
        display_order,
        is_active,
        created_at,
        updated_at
      FROM services
      WHERE id = $1 AND business_id = $2 AND is_active = true
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [id, businessId]);
    if (rows.length === 0) return null;
    return this.mapRowToEntity(rows[0]);
  }

  async findById(id: string): Promise<ServiceEntity | null> {
    const query = `
      SELECT 
        id,
        business_id,
        name,
        description,
        duration_minutes,
        base_price,
        prep_buffer_minutes,
        cleanup_buffer_minutes,
        display_order,
        is_active,
        created_at,
        updated_at
      FROM services
      WHERE id = $1
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [id]);
    if (rows.length === 0) return null;
    return this.mapRowToEntity(rows[0]);
  }

  private mapRowToEntity(row: any): ServiceEntity {
    return {
      id: row.id,
      businessId: row.business_id,
      name: row.name,
      description: row.description,
      durationMinutes: Number(row.duration_minutes),
      basePrice: String(row.base_price),
      prepBufferMinutes: Number(row.prep_buffer_minutes),
      cleanupBufferMinutes: Number(row.cleanup_buffer_minutes),
      displayOrder: Number(row.display_order),
      isActive: Boolean(row.is_active),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

export const serviceRepository = new ServiceRepository();
