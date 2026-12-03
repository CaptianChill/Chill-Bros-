-- Owner approvals: money only moves after the owner clicks.
-- 1. Bills the daily run creates start as 'draft' and are only sent to the shop when the owner approves them.
-- 2. Sales reps, which clients each rep brought in, and the commission owed on each collected payment.
--    The owner pays reps by check and marks each payout paid. Nothing here sends money by itself.

ALTER TABLE vr_shop_bills DROP CONSTRAINT IF EXISTS vr_shop_bills_status_check;
ALTER TABLE vr_shop_bills ADD CONSTRAINT vr_shop_bills_status_check CHECK(status IN ('draft','open','paid','void'));

CREATE TABLE IF NOT EXISTS vr_reps (
 id bigserial PRIMARY KEY, name text NOT NULL, phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);

-- One rep per client. Commission is owed only on bills paid on or after `since`.
CREATE TABLE IF NOT EXISTS vr_rep_clients (
 buyer_id integer PRIMARY KEY REFERENCES buyers(id), rep_id bigint NOT NULL REFERENCES vr_reps(id),
 since timestamptz NOT NULL DEFAULT now()
);

-- One payout line per paid bill. The rate is locked when the line is created.
CREATE TABLE IF NOT EXISTS vr_rep_payouts (
 id bigserial PRIMARY KEY, rep_id bigint NOT NULL REFERENCES vr_reps(id), bill_id bigint NOT NULL UNIQUE REFERENCES vr_shop_bills(id),
 buyer_id integer NOT NULL REFERENCES buyers(id), rate_bp integer NOT NULL CHECK(rate_bp BETWEEN 0 AND 10000),
 amount_cents integer NOT NULL CHECK(amount_cents >= 0),
 status text NOT NULL DEFAULT 'owed' CHECK(status IN ('owed','paid','void')),
 check_no text NOT NULL DEFAULT '', note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS vr_rep_payouts_status_idx ON vr_rep_payouts(status, rep_id);

DO $block$
DECLARE table_name text;
BEGIN
  IF to_regprocedure('vr_record_admin_audit()') IS NULL THEN RETURN; END IF;
  FOREACH table_name IN ARRAY ARRAY['vr_reps','vr_rep_clients','vr_rep_payouts'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'vr_audit_' || table_name) THEN
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION vr_record_admin_audit()', 'vr_audit_' || table_name, table_name);
    END IF;
  END LOOP;
END;
$block$;
