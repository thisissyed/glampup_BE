import { pool } from "../config/database.js";
import { contentRepository } from "../repositories/content.repository.js";
import { env } from "../config/env.js";
import { cloudinaryStorageAdapter, CloudinaryUploadIntentResult } from "../integrations/storage/cloudinary-storage.adapter.js";
import { s3StorageAdapter, UploadIntentResult } from "../integrations/storage/s3-storage.adapter.js";
import { ValidationError, NotFoundError } from "../utils/errors.js";
import { ContentItemEntity } from "../types/index.js";

export class ContentService {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  // Expose storage adapters for runtime provider switching (Cloudinary primary, S3 standby)
  readonly cloudinaryStorage = cloudinaryStorageAdapter;
  readonly s3Storage = s3StorageAdapter;

  async createUploadIntent(
    fileName: string,
    mimeType: string,
    fileSizeBytes: number
  ): Promise<UploadIntentResult | CloudinaryUploadIntentResult> {
    if (env.STORAGE_PROVIDER === "s3") {
      // Standby S3 adapter
      return this.s3Storage.generateUploadIntent(fileName, mimeType, fileSizeBytes);
    }

    // Active Cloudinary adapter (Default)
    return this.cloudinaryStorage.generateUploadIntent(fileName, mimeType, fileSizeBytes);
  }

  async saveContentMetadata(params: {
    title: string;
    description?: string | null;
    category?: string;
    mimeType: string;
    publicUrl: string;
    thumbnailUrl?: string | null;
    fileSizeBytes: number;
    width?: number | null;
    height?: number | null;
    durationSeconds?: number | null;
    displayOrder?: number;
    consentGiven?: boolean;
  }): Promise<ContentItemEntity> {
    const query = `
      INSERT INTO content_items (
        business_id,
        title,
        description,
        category,
        mime_type,
        public_url,
        thumbnail_url,
        file_size_bytes,
        width,
        height,
        duration_seconds,
        display_order,
        is_published,
        consent_given,
        consent_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, false, $13,
        CASE WHEN $13 = true THEN NOW() ELSE NULL END
      )
      RETURNING *;
    `;

    const values = [
      this.businessId,
      params.title,
      params.description || null,
      params.category || "portfolio",
      params.mimeType,
      params.publicUrl,
      params.thumbnailUrl || null,
      params.fileSizeBytes,
      params.width || null,
      params.height || null,
      params.durationSeconds || null,
      params.displayOrder || 0,
      Boolean(params.consentGiven),
    ];

    const { rows } = await pool.query(query, values);
    return rows[0];
  }

  async listAllContentForAdmin(): Promise<any[]> {
    const query = `
      SELECT *
      FROM content_items
      WHERE business_id = $1
      ORDER BY display_order ASC, created_at DESC;
    `;
    const { rows } = await pool.query(query, [this.businessId]);
    return rows;
  }

  async publishContent(contentId: string): Promise<any> {
    const checkQuery = `SELECT * FROM content_items WHERE id = $1 AND business_id = $2;`;
    const { rows } = await pool.query(checkQuery, [contentId, this.businessId]);
    if (rows.length === 0) {
      throw new NotFoundError(`Content with ID '${contentId}' not found.`);
    }

    const item = rows[0];
    if (!item.consent_given) {
      throw new ValidationError("Client consent must be recorded before publishing media to the public portfolio.");
    }

    const updateQuery = `
      UPDATE content_items
      SET is_published = true, updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `;
    const updateResult = await pool.query(updateQuery, [contentId]);
    return updateResult.rows[0];
  }

  async unpublishContent(contentId: string): Promise<any> {
    const updateQuery = `
      UPDATE content_items
      SET is_published = false, updated_at = NOW()
      WHERE id = $1 AND business_id = $2
      RETURNING *;
    `;
    const updateResult = await pool.query(updateQuery, [contentId, this.businessId]);
    if (updateResult.rows.length === 0) {
      throw new NotFoundError(`Content with ID '${contentId}' not found.`);
    }
    return updateResult.rows[0];
  }

  async deleteContent(contentId: string): Promise<boolean> {
    const query = `DELETE FROM content_items WHERE id = $1 AND business_id = $2;`;
    const { rowCount } = await pool.query(query, [contentId, this.businessId]);
    return (rowCount ?? 0) > 0;
  }
}

export const contentService = new ContentService();
