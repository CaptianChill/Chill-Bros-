-- Scheduling (lead visits + customer self-booking) and the notification outbox.

-- Visits booked straight from the lead page (look-overs, consults, quick fixes), before any estimate exists.
CREATE TABLE IF NOT EXISTS vr_appointments (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id),
 lead_id integer REFERENCES leads(id), customer_id bigint,
 starts_at timestamptz NOT NULL, duration_minutes integer NOT NULL DEFAULT 60 CHECK(duration_minutes BETWEEN 15 AND 480),
 purpose text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(buyer_id,id), CHECK(num_nonnulls(lead_id, customer_id) >= 1),
 FOREIGN KEY(buyer_id,customer_id) REFERENCES vr_customers(buyer_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS vr_one_open_visit_per_lead ON vr_appointments(buyer_id,lead_id) WHERE status='confirmed' AND lead_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS vr_appointments_buyer_time ON vr_appointments(buyer_id,starts_at);

-- Who picks the drop-off time once a quote is approved: the shop, or the customer from open slots.
ALTER TABLE vr_estimates ADD COLUMN IF NOT EXISTS scheduling text NOT NULL DEFAULT 'shop' CHECK(scheduling IN ('shop','customer'));
ALTER TABLE vr_estimates ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE vr_jobs ADD COLUMN IF NOT EXISTS booked_by text NOT NULL DEFAULT 'shop' CHECK(booked_by IN ('shop','customer'));

-- Every customer/shop/owner email and text, sent or held. dedupe_key stops double sends on retries.
CREATE TABLE IF NOT EXISTS vr_notifications (
 id bigserial PRIMARY KEY, buyer_id integer REFERENCES buyers(id),
 event text NOT NULL, audience text NOT NULL CHECK(audience IN ('customer','shop','owner')),
 channel text NOT NULL CHECK(channel IN ('email','sms')), recipient text NOT NULL,
 subject text NOT NULL DEFAULT '', body text NOT NULL, dedupe_key text NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'held' CHECK(status IN ('held','sending','sent','failed','skipped')),
 provider_id text, error text, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS vr_notifications_buyer_idx ON vr_notifications(buyer_id,created_at DESC);

DO $block$
DECLARE table_name text;
BEGIN
  IF to_regprocedure('vr_record_admin_audit()') IS NULL THEN RETURN; END IF;
  FOREACH table_name IN ARRAY ARRAY['vr_appointments'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'vr_audit_' || table_name) THEN
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION vr_record_admin_audit()', 'vr_audit_' || table_name, table_name);
    END IF;
  END LOOP;
END;
$block$;
