CREATE TABLE IF NOT EXISTS vr_business_settings (buyer_id integer PRIMARY KEY REFERENCES buyers(id), config jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vr_customers (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id), name text NOT NULL,
 phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', vehicle text NOT NULL DEFAULT '',
 contact_key text NOT NULL, source_lead_id integer REFERENCES leads(id), source_assignment_id integer REFERENCES assignments(id),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(buyer_id,id), UNIQUE(buyer_id,contact_key)
);
CREATE TABLE IF NOT EXISTS vr_estimates (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id), customer_id bigint NOT NULL,
 title text NOT NULL, items jsonb NOT NULL, total_cents integer NOT NULL CHECK(total_cents>0),
 deposit_cents integer NOT NULL DEFAULT 0 CHECK(deposit_cents>=0 AND deposit_cents<=total_cents),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved')),
 approval_token text NOT NULL UNIQUE, request_key text NOT NULL,
 approved_at timestamptz, approved_name text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(buyer_id,id), UNIQUE(buyer_id,request_key), FOREIGN KEY(buyer_id,customer_id) REFERENCES vr_customers(buyer_id,id)
);
CREATE TABLE IF NOT EXISTS vr_jobs (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id), estimate_id bigint NOT NULL,
 scheduled_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','in_progress','completed')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(buyer_id,id), UNIQUE(buyer_id,estimate_id), FOREIGN KEY(buyer_id,estimate_id) REFERENCES vr_estimates(buyer_id,id)
);
CREATE TABLE IF NOT EXISTS vr_invoices (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id), job_id bigint NOT NULL,
 total_cents integer NOT NULL CHECK(total_cents>0), paid_cents integer NOT NULL DEFAULT 0 CHECK(paid_cents>=0 AND paid_cents<=total_cents),
 status text NOT NULL DEFAULT 'unpaid' CHECK(status IN ('unpaid','partial','paid')),
 invoice_token text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(buyer_id,id), UNIQUE(buyer_id,job_id), FOREIGN KEY(buyer_id,job_id) REFERENCES vr_jobs(buyer_id,id)
);
CREATE INDEX IF NOT EXISTS vr_customers_buyer_idx ON vr_customers(buyer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS vr_estimates_buyer_idx ON vr_estimates(buyer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS vr_jobs_buyer_idx ON vr_jobs(buyer_id,scheduled_at);
CREATE INDEX IF NOT EXISTS vr_invoices_buyer_idx ON vr_invoices(buyer_id,created_at DESC);
