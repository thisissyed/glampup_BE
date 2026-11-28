-- 010_seed_gallery_content.sql

INSERT INTO content_items (
  business_id, title, description, category, mime_type, public_url, thumbnail_url,
  file_size_bytes, width, height, display_order, is_published, consent_given, consent_at
)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  'Regal Royal Red Bride',
  'Classic crimson bridal look with royal gold cut crease, flawless HD skin, and defined traditional elegance.',
  'bridal',
  'image/jpeg',
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
  1500000, 1200, 1600, 1, true, true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM content_items WHERE title = 'Regal Royal Red Bride');

INSERT INTO content_items (
  business_id, title, description, category, mime_type, public_url, thumbnail_url,
  file_size_bytes, width, height, display_order, is_published, consent_given, consent_at
)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  'Luminous Rose Gold Reception',
  'Soft glass skin finish with romantic rose-gold shimmer eyes and a velvet nude lip.',
  'reception',
  'image/jpeg',
  'https://images.unsplash.com/photo-1595955793665-c7263b616428?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1595955793665-c7263b616428?auto=format&fit=crop&w=600&q=80',
  1800000, 1200, 1600, 2, true, true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM content_items WHERE title = 'Luminous Rose Gold Reception');

INSERT INTO content_items (
  business_id, title, description, category, mime_type, public_url, thumbnail_url,
  file_size_bytes, width, height, display_order, is_published, consent_given, consent_at
)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  'Dewy Pastel Engagement Video',
  'Effortless daytime glow tailored for pastel ensembles, natural lighting slow motion video reel.',
  'engagement',
  'video/mp4',
  'https://assets.mixkit.co/videos/preview/mixkit-fashion-model-in-a-traditional-indian-dress-41551-large.mp4',
  'https://images.unsplash.com/photo-1583241800698-e8ab01830a07?auto=format&fit=crop&w=600&q=80',
  4500000, 1080, 1920, 3, true, true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM content_items WHERE title = 'Dewy Pastel Engagement Video');

INSERT INTO content_items (
  business_id, title, description, category, mime_type, public_url, thumbnail_url,
  file_size_bytes, width, height, display_order, is_published, consent_given, consent_at
)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  'High Fashion Editorial Glow',
  'Sleek editorial artistry focusing on graphic eye accents and ultra-hydrated dewy skin.',
  'editorial',
  'image/jpeg',
  'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80',
  1400000, 1200, 1600, 4, true, true, NOW()
WHERE NOT EXISTS (SELECT 1 FROM content_items WHERE title = 'High Fashion Editorial Glow');
