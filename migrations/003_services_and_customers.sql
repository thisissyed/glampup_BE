-- 003_services_and_customers.sql

CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_minutes SMALLINT NOT NULL,
  base_price NUMERIC(10, 2) NOT NULL,
  prep_buffer_minutes SMALLINT NOT NULL DEFAULT 15,
  cleanup_buffer_minutes SMALLINT NOT NULL DEFAULT 15,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_services_business_name UNIQUE (business_id, name),
  CONSTRAINT uq_services_business_id_id UNIQUE (id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_services_business_active 
  ON services (business_id, is_active, display_order);

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  email TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_customers_business_phone UNIQUE (business_id, phone_e164),
  CONSTRAINT uq_customers_business_id_id UNIQUE (id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_customers_business_name 
  ON customers (business_id, full_name);
