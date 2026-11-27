-- 008_seed_business_and_services.sql

-- 1. Insert default business identity
INSERT INTO businesses (id, name, slug, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Glamup With Rumsha',
  'glamup-with-rumsha',
  true
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  is_active = EXCLUDED.is_active;

-- 2. Insert default business settings
INSERT INTO business_settings (
  business_id,
  timezone,
  phone,
  email,
  service_area_label,
  travel_fee_policy,
  upi_id,
  cancellation_policy,
  verification_reminder_hours
)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Asia/Kolkata',
  '+919876543210',
  'contact@glamupwithrumsha.example.com',
  'Bengaluru & Surrounding Areas',
  '{"base_fee": 500}'::jsonb,
  'rumsha@upi',
  'Advance payment is required for confirmation. Revisions and cancellations adhere to travel policies.',
  24
)
ON CONFLICT (business_id) DO UPDATE SET
  timezone = EXCLUDED.timezone,
  service_area_label = EXCLUDED.service_area_label;

-- 3. Insert baseline services
INSERT INTO services (
  id,
  business_id,
  name,
  description,
  duration_minutes,
  base_price,
  prep_buffer_minutes,
  cleanup_buffer_minutes,
  display_order,
  is_active
)
VALUES 
  (
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000001',
    'Bridal Makeup',
    'Complete HD/Airbrush bridal glam including hair styling, draping, and lashes.',
    180,
    15000.00,
    20,
    20,
    1,
    true
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000001',
    'Party Makeup',
    'Glamorous party look tailored for receptions, sangeet, or celebratory events.',
    90,
    5000.00,
    15,
    15,
    2,
    true
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    '00000000-0000-0000-0000-000000000001',
    'Engagement Makeup',
    'Subtle yet striking engagement styling with HD finish and hair styling.',
    120,
    8000.00,
    15,
    15,
    3,
    true
  )
ON CONFLICT (business_id, name) DO NOTHING;
