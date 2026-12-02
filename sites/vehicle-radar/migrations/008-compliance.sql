-- Launch compliance (2026-12-02): proof of contact consent, customer opt-outs, client terms acceptance,
-- and a shared lockout for wrong owner PINs (the in-memory limiter resets per serverless instance).

-- What the person agreed to when they sent a form (TCPA proof): exact checkbox wording, page, and browser.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_text text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_page text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_ip text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_user_agent text;

-- A customer who unsubscribed from a shop's review requests and service reminders.
ALTER TABLE vr_customers ADD COLUMN IF NOT EXISTS marketing_opt_out_at timestamptz;

-- A shop accepting BookedUp's Terms of Service and Client Service Agreement before paying a bill.
ALTER TABLE vr_shop_bills ADD COLUMN IF NOT EXISTS terms_version text;
ALTER TABLE vr_shop_bills ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE vr_shop_bills ADD COLUMN IF NOT EXISTS terms_accepted_name text;
ALTER TABLE vr_shop_bills ADD COLUMN IF NOT EXISTS terms_accepted_ip text;

-- Wrong owner PIN attempts, shared by every serverless instance.
CREATE TABLE IF NOT EXISTS vr_auth_failures (
 id bigserial PRIMARY KEY, scope text NOT NULL, ip text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vr_auth_failures_recent_idx ON vr_auth_failures(created_at DESC);
