-- BookedUp bills to shops (setup fee, monthly or yearly plan) and customer follow-ups (review requests, service reminders).

-- One row per bill BookedUp sends a shop. A bill is paid online through BookedUp's own Square account
-- (verified with Square before it is marked paid) or marked paid by the owner (cash, check, other).
CREATE TABLE IF NOT EXISTS vr_shop_bills (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id),
 kind text NOT NULL CHECK(kind IN ('setup','month','year','other')), period text NOT NULL,
 description text NOT NULL, amount_cents integer NOT NULL CHECK(amount_cents > 0),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','paid','void')),
 bill_token text NOT NULL UNIQUE, request_key text NOT NULL UNIQUE,
 due_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
 merchant_id text, location_id text, square_order_id text UNIQUE, square_payment_id text UNIQUE, checkout_url text, receipt_url text,
 paid_at timestamptz, paid_method text CHECK(paid_method IS NULL OR paid_method IN ('card_online','cash','check','card','zelle','other')),
 note text NOT NULL DEFAULT '',
 UNIQUE(buyer_id, kind, period)
);
CREATE INDEX IF NOT EXISTS vr_shop_bills_buyer_idx ON vr_shop_bills(buyer_id, created_at DESC);

-- Review requests and service reminders, scheduled when a job is paid in full and sent by the daily run.
CREATE TABLE IF NOT EXISTS vr_followups (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id),
 kind text NOT NULL CHECK(kind IN ('review','reminder')), estimate_id bigint NOT NULL,
 due_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','sent','skipped','cancelled')),
 note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), done_at timestamptz,
 UNIQUE(buyer_id, kind, estimate_id),
 FOREIGN KEY(buyer_id, estimate_id) REFERENCES vr_estimates(buyer_id, id)
);
CREATE INDEX IF NOT EXISTS vr_followups_due_idx ON vr_followups(due_at) WHERE status = 'scheduled';

DO $block$
DECLARE table_name text;
BEGIN
  IF to_regprocedure('vr_record_admin_audit()') IS NULL THEN RETURN; END IF;
  FOREACH table_name IN ARRAY ARRAY['vr_shop_bills'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'vr_audit_' || table_name) THEN
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION vr_record_admin_audit()', 'vr_audit_' || table_name, table_name);
    END IF;
  END LOOP;
END;
$block$;
