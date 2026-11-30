import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { pool } from "../../src/config/database.js";
import { authService } from "../../src/services/auth.service.js";

describe("Featured Reels & Gallery Content API", () => {
  let adminToken: string;
  let testBaselineReelId: string;

  beforeAll(async () => {
    adminToken = authService.createAdminSessionToken();
    const res = await pool.query(
      `INSERT INTO featured_reels (business_id, title, look_category, instagram_url, thumbnail_url, view_count_raw, view_count_display, is_active, display_order)
       VALUES ('00000000-0000-0000-0000-000000000001', 'Vitest Baseline Reel', 'Bridal Artistry', 'https://www.instagram.com/reel/vitest123', 'https://images.unsplash.com/photo-1610030469983-98e550d6193c', 500000, '500K', true, 1)
       RETURNING id`
    );
    testBaselineReelId = res.rows[0].id;
  });

  afterAll(async () => {
    // Cleanup test reels created
    if (testBaselineReelId) {
      await pool.query("DELETE FROM featured_reels WHERE id = $1", [testBaselineReelId]);
    }
    await pool.query("DELETE FROM featured_reels WHERE title LIKE 'Test Viral Reel%'");
  });

  describe("Public Reels Endpoint", () => {
    it("GET /api/v1/public/reels returns active reels", async () => {
      const res = await request(app).get("/api/v1/public/reels");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0]).toHaveProperty("viewCountDisplay");
    });
  });

  describe("Admin Reels CRUD Endpoints", () => {
    let createdReelId: string;

    it("POST /api/v1/dashboard/reels requires admin auth", async () => {
      const res = await request(app).post("/api/v1/dashboard/reels").send({
        title: "Test Viral Reel",
        instagramUrl: "https://instagram.com/reel/123",
        thumbnailUrl: "https://example.com/img.jpg",
        viewCountDisplay: "1.5M",
      });
      expect(res.status).toBe(401);
    });

    it("POST /api/v1/dashboard/reels creates a new reel", async () => {
      const res = await request(app)
        .post("/api/v1/dashboard/reels")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Test Viral Reel Spotlight",
          lookCategory: "Editorial Bride",
          instagramUrl: "https://www.instagram.com/reel/test-123/",
          thumbnailUrl: "https://example.com/poster.jpg",
          videoPreviewUrl: "https://example.com/video.mp4",
          viewCountRaw: 1500000,
          viewCountDisplay: "1.5M",
          audioTitle: "Trending Sound",
          captionSnippet: "Captivating twilight glam",
        });

      expect(res.status).toBe(201);
      expect(res.body.data).toHaveProperty("id");
      expect(res.body.data.title).toBe("Test Viral Reel Spotlight");
      expect(res.body.data.viewCountDisplay).toBe("1.5M");
      createdReelId = res.body.data.id;
    });

    it("PUT /api/v1/dashboard/reels/:id updates reel", async () => {
      const res = await request(app)
        .put(`/api/v1/dashboard/reels/${createdReelId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          viewCountDisplay: "2.1M",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.viewCountDisplay).toBe("2.1M");
    });

    it("POST /api/v1/dashboard/reels/:id/toggle-active toggles status", async () => {
      const res = await request(app)
        .post(`/api/v1/dashboard/reels/${createdReelId}/toggle-active`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ isActive: false });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);
    });

    it("DELETE /api/v1/dashboard/reels/:id removes reel", async () => {
      const res = await request(app)
        .delete(`/api/v1/dashboard/reels/${createdReelId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);
    });
  });

  describe("Admin Gallery Content Delete Endpoint", () => {
    it("DELETE /api/v1/dashboard/portfolio/:id removes media", async () => {
      // Create temporary content item to delete
      const insert = await pool.query(`
        INSERT INTO content_items (
          business_id, title, category, mime_type, public_url, file_size_bytes, consent_given
        ) VALUES (
          '00000000-0000-0000-0000-000000000001', 'Temp Delete Test', 'bridal', 'image/jpeg', 'https://example.com/pic.jpg', 100, true
        ) RETURNING id;
      `);
      const tempId = insert.rows[0].id;

      const res = await request(app)
        .delete(`/api/v1/dashboard/portfolio/${tempId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);
    });
  });
});
