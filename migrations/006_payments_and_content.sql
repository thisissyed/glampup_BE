-- 006_payments_and_content.sql

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  quotation_revision_id UUID,
  payment_purpose TEXT NOT NULL CHECK (payment_purpose IN ('advance', 'balance', 'refund')),
  claimed_amount NUMERIC(10, 2),
  verified_amount NUMERIC(10, 2),
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('upi', 'cash', 'bank_transfer', 'razorpay', 'other')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'submitted', 'verified', 'rejected', 'refunded', 'partially_refunded')
  ),
  transaction_reference TEXT,
  proof_url TEXT,
  submitted_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  verification_notes TEXT,
  gateway_payment_id TEXT,
  gateway_order_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_payment_quotation_booking FOREIGN KEY (quotation_revision_id, booking_id) 
    REFERENCES quotation_revisions(id, booking_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_payments_booking_status 
  ON payments (booking_id, status);

CREATE TABLE IF NOT EXISTS content_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'portfolio',
  mime_type TEXT NOT NULL,
  public_url TEXT NOT NULL,
  thumbnail_url TEXT,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  duration_seconds NUMERIC(8, 2),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  consent_given BOOLEAN NOT NULL DEFAULT false,
  consent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_published_consent 
  ON content_items (business_id, is_published, consent_given, display_order);
