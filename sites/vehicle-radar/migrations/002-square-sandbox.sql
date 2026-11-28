ALTER TABLE vr_estimates ADD COLUMN IF NOT EXISTS deposit_paid_cents integer NOT NULL DEFAULT 0 CHECK(deposit_paid_cents >= 0 AND deposit_paid_cents <= deposit_cents);
CREATE TABLE IF NOT EXISTS vr_payment_requests (
 id bigserial PRIMARY KEY, buyer_id integer NOT NULL REFERENCES buyers(id),
 estimate_id bigint, invoice_id bigint, amount_cents integer NOT NULL CHECK(amount_cents > 0),
 request_key text NOT NULL UNIQUE, merchant_id text NOT NULL, location_id text NOT NULL,
 square_order_id text UNIQUE, square_payment_id text UNIQUE, checkout_url text, receipt_url text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed','failed')),
 created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 CHECK(num_nonnulls(estimate_id, invoice_id) = 1),
 FOREIGN KEY(buyer_id,estimate_id) REFERENCES vr_estimates(buyer_id,id),
 FOREIGN KEY(buyer_id,invoice_id) REFERENCES vr_invoices(buyer_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS vr_one_pending_payment ON vr_payment_requests(buyer_id,coalesce(estimate_id,0),coalesce(invoice_id,0)) WHERE status='pending';
