-- Counter payments (cash, card terminal, check, Zelle) get their own ledger.
-- Before this, record_deposit / record_payment only bumped the running totals, and the
-- Square webhook rebuilt those totals from online payments alone, so the first online
-- payment wiped any counter payment recorded earlier. Totals are now always
-- online (vr_payment_requests) + counter (vr_manual_payments).
CREATE TABLE IF NOT EXISTS vr_manual_payments (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id),
 estimate_id bigint, invoice_id bigint, amount_cents integer NOT NULL CHECK(amount_cents > 0),
 method text NOT NULL DEFAULT 'other' CHECK(method IN ('cash','card','check','zelle','other')),
 note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(estimate_id, invoice_id) = 1),
 FOREIGN KEY(buyer_id,estimate_id) REFERENCES vr_estimates(buyer_id,id),
 FOREIGN KEY(buyer_id,invoice_id) REFERENCES vr_invoices(buyer_id,id)
);
CREATE INDEX IF NOT EXISTS vr_manual_payments_estimate_idx ON vr_manual_payments(buyer_id,estimate_id) WHERE estimate_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS vr_manual_payments_invoice_idx ON vr_manual_payments(buyer_id,invoice_id) WHERE invoice_id IS NOT NULL;

-- Backfill: anything already in the totals that online payments don't explain was recorded by hand.
INSERT INTO vr_manual_payments(buyer_id,estimate_id,amount_cents,method,note)
SELECT e.buyer_id,e.id,e.deposit_paid_cents-coalesce(o.paid,0),'other','Backfilled from deposit total'
FROM vr_estimates e LEFT JOIN (SELECT buyer_id,estimate_id,sum(amount_cents) AS paid FROM vr_payment_requests WHERE status='completed' AND estimate_id IS NOT NULL GROUP BY 1,2) o
  ON o.buyer_id=e.buyer_id AND o.estimate_id=e.id
WHERE e.deposit_paid_cents-coalesce(o.paid,0) > 0
  AND NOT EXISTS(SELECT 1 FROM vr_manual_payments m WHERE m.buyer_id=e.buyer_id AND m.estimate_id=e.id);
INSERT INTO vr_manual_payments(buyer_id,invoice_id,amount_cents,method,note)
SELECT i.buyer_id,i.id,i.paid_cents-e.deposit_paid_cents-coalesce(o.paid,0),'other','Backfilled from invoice total'
FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id
LEFT JOIN (SELECT buyer_id,invoice_id,sum(amount_cents) AS paid FROM vr_payment_requests WHERE status='completed' AND invoice_id IS NOT NULL GROUP BY 1,2) o
  ON o.buyer_id=i.buyer_id AND o.invoice_id=i.id
WHERE i.paid_cents-e.deposit_paid_cents-coalesce(o.paid,0) > 0
  AND NOT EXISTS(SELECT 1 FROM vr_manual_payments m WHERE m.buyer_id=i.buyer_id AND m.invoice_id=i.id);

DO $block$
BEGIN
  IF to_regprocedure('vr_record_admin_audit()') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'vr_audit_vr_manual_payments') THEN
    CREATE TRIGGER vr_audit_vr_manual_payments AFTER INSERT OR UPDATE OR DELETE ON vr_manual_payments FOR EACH ROW EXECUTE FUNCTION vr_record_admin_audit();
  END IF;
END;
$block$;
