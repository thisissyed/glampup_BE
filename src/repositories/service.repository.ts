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

  async findAllServices(businessId = "00000000-0000-0000-0000-000000000001"): Promise<ServiceEntity[]> {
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
      WHERE business_id = $1
      ORDER BY display_order ASC, created_at DESC;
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

  async createService(input: {
    businessId?: string;
    name: string;
    description?: string;
    durationMinutes: number;
    basePrice: number | string;
    prepBufferMinutes?: number;
    cleanupBufferMinutes?: number;
    displayOrder?: number;
    isActive?: boolean;
  }): Promise<ServiceEntity> {
    const businessId = input.businessId || "00000000-0000-0000-0000-000000000001";
    const query = `
      INSERT INTO services (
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
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
      RETURNING *;
    `;

    const values = [
      businessId,
      input.name,
      input.description || "",
      input.durationMinutes,
      input.basePrice,
      input.prepBufferMinutes ?? 15,
      input.cleanupBufferMinutes ?? 15,
      input.displayOrder ?? 0,
      input.isActive ?? true,
    ];

    const { rows } = await pool.query(query, values);
    return this.mapRowToEntity(rows[0]);
  }

  async updateService(
    id: string,
    input: {
      name?: string;
      description?: string;
      durationMinutes?: number;
      basePrice?: number | string;
      prepBufferMinutes?: number;
      cleanupBufferMinutes?: number;
      displayOrder?: number;
      isActive?: boolean;
    },
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<ServiceEntity | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (input.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(input.name);
    }
    if (input.description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(input.description);
    }
    if (input.durationMinutes !== undefined) {
      fields.push(`duration_minutes = $${idx++}`);
      values.push(input.durationMinutes);
    }
    if (input.basePrice !== undefined) {
      fields.push(`base_price = $${idx++}`);
      values.push(input.basePrice);
    }
    if (input.prepBufferMinutes !== undefined) {
      fields.push(`prep_buffer_minutes = $${idx++}`);
      values.push(input.prepBufferMinutes);
    }
    if (input.cleanupBufferMinutes !== undefined) {
      fields.push(`cleanup_buffer_minutes = $${idx++}`);
      values.push(input.cleanupBufferMinutes);
    }
    if (input.displayOrder !== undefined) {
      fields.push(`display_order = $${idx++}`);
      values.push(input.displayOrder);
    }
    if (input.isActive !== undefined) {
      fields.push(`is_active = $${idx++}`);
      values.push(input.isActive);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push("updated_at = NOW()");
    values.push(id, businessId);

    const query = `
      UPDATE services
      SET ${fields.join(", ")}
      WHERE id = $${idx++} AND business_id = $${idx++}
      RETURNING *;
    `;

    const { rows } = await pool.query(query, values);
    if (rows.length === 0) return null;
    return this.mapRowToEntity(rows[0]);
  }

  async toggleActive(
    id: string,
    isActive?: boolean,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<ServiceEntity | null> {
    const query =
      isActive === undefined
        ? `UPDATE services SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1 AND business_id = $2 RETURNING *;`
        : `UPDATE services SET is_active = $3, updated_at = NOW() WHERE id = $1 AND business_id = $2 RETURNING *;`;

    const values = isActive === undefined ? [id, businessId] : [id, businessId, isActive];
    const { rows } = await pool.query(query, values);
    if (rows.length === 0) return null;
    return this.mapRowToEntity(rows[0]);
  }

  async deleteService(
    id: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<boolean> {
    try {
      const { rowCount } = await pool.query(
        "DELETE FROM services WHERE id = $1 AND business_id = $2;",
        [id, businessId]
      );
      return (rowCount ?? 0) > 0;
    } catch {
      // If foreign key constraint (e.g. existing bookings), soft delete by setting inactive
      await pool.query(
        "UPDATE services SET is_active = false, updated_at = NOW() WHERE id = $1 AND business_id = $2;",
        [id, businessId]
      );
      return true;
    }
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
