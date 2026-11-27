import { pool } from "../config/database.js";
import { ContentItemEntity } from "../types/index.js";

export class ContentRepository {
  async findPublishedConsentedContent(
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<ContentItemEntity[]> {
    const query = `
      SELECT 
        id,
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
        metadata,
        display_order,
        is_published,
        consent_given,
        consent_at,
        created_at,
        updated_at
      FROM content_items
      WHERE business_id = $1 
        AND is_published = true 
        AND consent_given = true
      ORDER BY display_order ASC, created_at DESC;
    `;

    const { rows } = await pool.query(query, [businessId]);
    return rows.map((row) => ({
      id: row.id,
      businessId: row.business_id,
      title: row.title,
      description: row.description,
      category: row.category,
      mimeType: row.mime_type,
      publicUrl: row.public_url,
      thumbnailUrl: row.thumbnail_url,
      fileSizeBytes: Number(row.file_size_bytes),
      width: row.width ? Number(row.width) : null,
      height: row.height ? Number(row.height) : null,
      durationSeconds: row.duration_seconds ? Number(row.duration_seconds) : null,
      metadata: row.metadata || {},
      displayOrder: Number(row.display_order),
      isPublished: Boolean(row.is_published),
      consentGiven: Boolean(row.consent_given),
      consentAt: row.consent_at ? new Date(row.consent_at) : null,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    }));
  }
}

export const contentRepository = new ContentRepository();
