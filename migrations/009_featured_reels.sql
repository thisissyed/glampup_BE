-- 009_featured_reels.sql

CREATE TABLE IF NOT EXISTS featured_reels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  look_category TEXT NOT NULL DEFAULT 'Bridal Glam',
  instagram_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  video_preview_url TEXT,
  view_count_raw BIGINT NOT NULL DEFAULT 1000000,
  view_count_display TEXT NOT NULL,
  audio_title TEXT,
  caption_snippet TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_featured_reels_active_order 
  ON featured_reels (business_id, is_active, display_order);

-- Seed initial viral reels if table is empty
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
  is_active
)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  'The Royal Crimson Glass Skin Reveal',
  'Bridal Artistry',
  'https://www.instagram.com/reel/C7x9zQ4Sxyz/',
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1080&q=80',
  'https://assets.mixkit.co/videos/preview/mixkit-fashion-model-in-a-traditional-indian-dress-41551-large.mp4',
  2400000,
  '2.4M',
  'Backstage Acoustic · Trending Audio',
  'Bespoke on-location crimson bridal transformation in soft sunset twilight.',
  1,
  true,
  true
WHERE NOT EXISTS (SELECT 1 FROM featured_reels LIMIT 1);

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
  is_active
)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  'Luminous Rose Gold Reception Glam',
  'Reception Night',
  'https://www.instagram.com/reel/C8y01P5Abcd/',
  'https://images.unsplash.com/photo-1595955793665-c7263b616428?auto=format&fit=crop&w=1080&q=80',
  'https://assets.mixkit.co/videos/preview/mixkit-model-posing-for-the-camera-in-a-studio-41554-large.mp4',
  1800000,
  '1.8M',
  'Acoustic Strings · Viral Sound',
  'Liquid glass finish sculpted for high-definition stage lights and celebrations.',
  2,
  true,
  true
WHERE (SELECT COUNT(*) FROM featured_reels) = 1;
