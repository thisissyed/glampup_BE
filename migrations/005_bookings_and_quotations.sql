-- 005_bookings_and_quotations.sql

-- Immutable helper to allow reserved_range to be used in a generated column and GiST index
CREATE OR REPLACE FUNCTION calculate_booking_reserved_range(
  p_event_starts_at TIMESTAMPTZ,
  p_event_ends_at TIMESTAMPTZ,
  p_prep_buffer_minutes INTEGER,
  p_travel_buffer_minutes INTEGER,
  p_cleanup_buffer_minutes INTEGER
)
RETURNS TSTZRANGE
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT tstzrange(
    p_event_starts_at - ((p_prep_buffer_minutes + p_travel_buffer_minutes) * INTERVAL '1 minute'),
    p_event_ends_at + (p_cleanup_buffer_minutes * INTERVAL '1 minute'),
    '[)'
  );
$$;

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL,
  service_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'awaiting_advance', 'payment_verification', 'confirmed', 'rejected', 'cancelled', 'expired', 'completed')
  ),
  event_starts_at TIMESTAMPTZ NOT NULL,
  event_ends_at TIMESTAMPTZ NOT NULL,
  event_address TEXT NOT NULL,
  people_count INTEGER NOT NULL DEFAULT 1,
  customer_notes TEXT,
  service_name_snapshot TEXT NOT NULL,
  service_duration_minutes_snapshot INTEGER NOT NULL,
  prep_buffer_minutes_snapshot INTEGER NOT NULL DEFAULT 15,
  travel_buffer_minutes_snapshot INTEGER NOT NULL DEFAULT 30,
  cleanup_buffer_minutes_snapshot INTEGER NOT NULL DEFAULT 15,
  quoted_total NUMERIC(10, 2),
  travel_fee NUMERIC(10, 2),
  advance_required NUMERIC(10, 2),
  balance_due NUMERIC(10, 2),
  currency TEXT NOT NULL DEFAULT 'INR',
  cancellation_policy_snapshot TEXT,
  current_quotation_revision_id UUID,
  access_token_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  reserved_range TSTZRANGE GENERATED ALWAYS AS (
    calculate_booking_reserved_range(
      event_starts_at,
      event_ends_at,
      prep_buffer_minutes_snapshot,
      travel_buffer_minutes_snapshot,
      cleanup_buffer_minutes_snapshot
    )
  ) STORED,
  CONSTRAINT fk_booking_customer FOREIGN KEY (customer_id, business_id) REFERENCES customers(id, business_id) ON DELETE RESTRICT,
  CONSTRAINT fk_booking_service FOREIGN KEY (service_id, business_id) REFERENCES services(id, business_id) ON DELETE RESTRICT,
  CONSTRAINT uq_bookings_id_business UNIQUE (id, business_id),
  CONSTRAINT exclude_overlapping_active_bookings EXCLUDE USING gist (
    business_id WITH =,
    reserved_range WITH &&
  ) WHERE (status IN ('awaiting_advance', 'payment_verification', 'confirmed'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_business_status 
  ON bookings (business_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_business_event_starts 
  ON bookings (business_id, event_starts_at);

CREATE TABLE IF NOT EXISTS quotation_revisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  quoted_total NUMERIC(10, 2) NOT NULL,
  travel_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  advance_required NUMERIC(10, 2) NOT NULL,
  balance_due NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_deadline TIMESTAMPTZ NOT NULL,
  cancellation_policy_snapshot TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_quotation_revisions_booking_rev UNIQUE (booking_id, revision_number),
  CONSTRAINT uq_quotation_revisions_id_booking UNIQUE (id, booking_id)
);

CREATE INDEX IF NOT EXISTS idx_quotation_revisions_deadline 
  ON quotation_revisions (booking_id, payment_deadline);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_booking_current_quotation'
  ) THEN
    ALTER TABLE bookings 
      ADD CONSTRAINT fk_booking_current_quotation 
      FOREIGN KEY (current_quotation_revision_id, id) 
      REFERENCES quotation_revisions(id, booking_id) 
      ON DELETE SET NULL;
  END IF;
END $$;
