import { pool } from "../config/database.js";

export interface FeaturedReelEntity {
  id: string;
  businessId: string;
  title: string;
  lookCategory: string;
  instagramUrl: string;
  thumbnailUrl: string;
  videoPreviewUrl: string | null;
  viewCountRaw: number;
  viewCountDisplay: string;
  audioTitle: string | null;
  captionSnippet: string | null;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class ReelRepository {
  async findActiveReels(
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<FeaturedReelEntity[]> {
    const query = `
      SELECT *
      FROM featured_reels
      WHERE business_id = $1 AND is_active = true
      ORDER BY display_order ASC, created_at DESC;
    `;
    const { rows } = await pool.query(query, [businessId]);
    return rows.map(this.mapRowToEntity);
  }

  async findAllReels(
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<FeaturedReelEntity[]> {
    const query = `
      SELECT *
      FROM featured_reels
      WHERE business_id = $1
      ORDER BY display_order ASC, created_at DESC;
    `;
    const { rows } = await pool.query(query, [businessId]);
    return rows.map(this.mapRowToEntity);
  }

  async findReelById(
    id: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<FeaturedReelEntity | null> {
    const query = `
      SELECT *
      FROM featured_reels
      WHERE id = $1 AND business_id = $2;
    `;
    const { rows } = await pool.query(query, [id, businessId]);
    if (rows.length === 0) return null;
    return this.mapRowToEntity(rows[0]);
  }

  async createReel(input: {
    businessId?: string;
    title: string;
    lookCategory?: string;
    instagramUrl: string;
    thumbnailUrl: string;
    videoPreviewUrl?: string;
    viewCountRaw?: number;
    viewCountDisplay: string;
    audioTitle?: string;
    captionSnippet?: string;
    displayOrder?: number;
    isFeatured?: boolean;
    isActive?: boolean;
  }): Promise<FeaturedReelEntity> {
    const businessId = input.businessId || "00000000-0000-0000-0000-000000000001";
    const query = `
      INSERT INTO featured_reels (
        business_id,
        title,
        look_category,
        instagram_url,
        thumbnail_url,
        video_preview_url,
        view_count_raw,
        view_count_display,
        audio_title,
        caption_snippet,
        display_order,
        is_featured,
        is_active,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
      RETURNING *;
    `;

    const values = [
      businessId,
      input.title,
      input.lookCategory || "Bridal Glam",
      input.instagramUrl,
      input.thumbnailUrl,
      input.videoPreviewUrl || null,
      input.viewCountRaw || 1000000,
      input.viewCountDisplay,
      input.audioTitle || null,
      input.captionSnippet || null,
      input.displayOrder ?? 0,
      input.isFeatured ?? true,
      input.isActive ?? true,
    ];

    const { rows } = await pool.query(query, values);
    return this.mapRowToEntity(rows[0]);
  }

  async updateReel(
    id: string,
    input: {
      title?: string;
      lookCategory?: string;
      instagramUrl?: string;
      thumbnailUrl?: string;
      videoPreviewUrl?: string | null;
      viewCountRaw?: number;
      viewCountDisplay?: string;
      audioTitle?: string | null;
      captionSnippet?: string | null;
      displayOrder?: number;
      isFeatured?: boolean;
      isActive?: boolean;
    },
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<FeaturedReelEntity | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (input.title !== undefined) {
      fields.push(`title = $${idx++}`);
      values.push(input.title);
    }
    if (input.lookCategory !== undefined) {
      fields.push(`look_category = $${idx++}`);
      values.push(input.lookCategory);
    }
    if (input.instagramUrl !== undefined) {
      fields.push(`instagram_url = $${idx++}`);
      values.push(input.instagramUrl);
    }
    if (input.thumbnailUrl !== undefined) {
      fields.push(`thumbnail_url = $${idx++}`);
      values.push(input.thumbnailUrl);
    }
    if (input.videoPreviewUrl !== undefined) {
      fields.push(`video_preview_url = $${idx++}`);
      values.push(input.videoPreviewUrl);
    }
    if (input.viewCountRaw !== undefined) {
      fields.push(`view_count_raw = $${idx++}`);
      values.push(input.viewCountRaw);
    }
    if (input.viewCountDisplay !== undefined) {
      fields.push(`view_count_display = $${idx++}`);
      values.push(input.viewCountDisplay);
    }
    if (input.audioTitle !== undefined) {
      fields.push(`audio_title = $${idx++}`);
      values.push(input.audioTitle);
    }
    if (input.captionSnippet !== undefined) {
      fields.push(`caption_snippet = $${idx++}`);
      values.push(input.captionSnippet);
    }
    if (input.displayOrder !== undefined) {
      fields.push(`display_order = $${idx++}`);
      values.push(input.displayOrder);
    }
    if (input.isFeatured !== undefined) {
      fields.push(`is_featured = $${idx++}`);
      values.push(input.isFeatured);
    }
    if (input.isActive !== undefined) {
      fields.push(`is_active = $${idx++}`);
      values.push(input.isActive);
    }

    if (fields.length === 0) {
      return this.findReelById(id, businessId);
    }

    fields.push("updated_at = NOW()");
    values.push(id, businessId);

    const query = `
      UPDATE featured_reels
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
  ): Promise<FeaturedReelEntity | null> {
    const query =
      isActive === undefined
        ? `UPDATE featured_reels SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1 AND business_id = $2 RETURNING *;`
        : `UPDATE featured_reels SET is_active = $3, updated_at = NOW() WHERE id = $1 AND business_id = $2 RETURNING *;`;

    const values = isActive === undefined ? [id, businessId] : [id, businessId, isActive];
    const { rows } = await pool.query(query, values);
    if (rows.length === 0) return null;
    return this.mapRowToEntity(rows[0]);
  }

  async deleteReel(
    id: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<boolean> {
    const query = `DELETE FROM featured_reels WHERE id = $1 AND business_id = $2;`;
    const { rowCount } = await pool.query(query, [id, businessId]);
    return (rowCount ?? 0) > 0;
  }

  private mapRowToEntity(row: any): FeaturedReelEntity {
    return {
      id: row.id,
      businessId: row.business_id,
      title: row.title,
      lookCategory: row.look_category,
      instagramUrl: row.instagram_url,
      thumbnailUrl: row.thumbnail_url,
      videoPreviewUrl: row.video_preview_url,
      viewCountRaw: Number(row.view_count_raw),
      viewCountDisplay: row.view_count_display,
      audioTitle: row.audio_title,
      captionSnippet: row.caption_snippet,
      displayOrder: Number(row.display_order),
      isFeatured: Boolean(row.is_featured),
      isActive: Boolean(row.is_active),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

export const reelRepository = new ReelRepository();
