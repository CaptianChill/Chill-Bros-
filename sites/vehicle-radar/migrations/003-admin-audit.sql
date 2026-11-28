CREATE TABLE IF NOT EXISTS vr_admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  entity text NOT NULL,
  record_id text NOT NULL,
  operation text NOT NULL,
  changed_fields text[] NOT NULL DEFAULT '{}'
);

CREATE OR REPLACE FUNCTION vr_record_admin_audit() RETURNS trigger LANGUAGE plpgsql AS $function$
DECLARE before_row jsonb; after_row jsonb; fields text[];
BEGIN
  before_row := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
  after_row := CASE WHEN TG_OP = 'DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
  SELECT coalesce(array_agg(key ORDER BY key), '{}'::text[]) INTO fields
  FROM (SELECT key FROM jsonb_object_keys(before_row || after_row) AS key
    WHERE before_row -> key IS DISTINCT FROM after_row -> key) AS changed;
  INSERT INTO vr_admin_audit(entity, record_id, operation, changed_fields)
    VALUES (TG_TABLE_NAME, coalesce(after_row ->> 'id', before_row ->> 'id', after_row ->> 'buyer_id', before_row ->> 'buyer_id', 'unknown'), TG_OP, fields);
  RETURN coalesce(NEW, OLD);
END;
$function$;

DO $block$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['buyers','leads','prospects','assignments','vr_business_settings','vr_customers','vr_estimates','vr_jobs','vr_invoices','vr_payment_requests'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'vr_audit_' || table_name) THEN
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION vr_record_admin_audit()', 'vr_audit_' || table_name, table_name);
    END IF;
  END LOOP;
END;
$block$;
