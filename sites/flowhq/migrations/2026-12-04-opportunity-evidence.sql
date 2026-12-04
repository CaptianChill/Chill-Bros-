-- Public-source research remains separate from customer-confirmed close readiness.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS research text NOT NULL DEFAULT '{}';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS research_ready integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS research_valid_until timestamptz;
