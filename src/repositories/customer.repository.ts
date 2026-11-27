import pg from "pg";
import { pool } from "../config/database.js";
import { CustomerEntity } from "../types/index.js";

export class CustomerRepository {
  async findOrCreate(
    dbClient: pg.PoolClient | pg.Pool,
    params: {
      businessId: string;
      fullName: string;
      phoneE164: string;
      email?: string | null;
    }
  ): Promise<CustomerEntity> {
    const query = `
      INSERT INTO customers (
        business_id,
        full_name,
        phone_e164,
        email
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (business_id, phone_e164) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        email = COALESCE(EXCLUDED.email, customers.email),
        updated_at = NOW()
      RETURNING *;
    `;

    const { rows } = await dbClient.query(query, [
      params.businessId,
      params.fullName.trim(),
      params.phoneE164,
      params.email ? params.email.trim().toLowerCase() : null,
    ]);

    return this.mapRow(rows[0]);
  }

  async findById(
    id: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<CustomerEntity | null> {
    const query = `
      SELECT *
      FROM customers
      WHERE id = $1 AND business_id = $2
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [id, businessId]);
    if (rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  async findByPhone(
    phoneE164: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<CustomerEntity | null> {
    const query = `
      SELECT *
      FROM customers
      WHERE phone_e164 = $1 AND business_id = $2
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [phoneE164, businessId]);
    if (rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  private mapRow(row: any): CustomerEntity {
    return {
      id: row.id,
      businessId: row.business_id,
      fullName: row.full_name,
      phoneE164: row.phone_e164,
      email: row.email,
      internalNotes: row.internal_notes,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

export const customerRepository = new CustomerRepository();
