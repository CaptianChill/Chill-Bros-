-- Apply to an isolated preview first. No billing, notification or payment changes.
CREATE TABLE IF NOT EXISTS vr_intake_submissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  buyer_id integer REFERENCES buyers(id),
  scope text NOT NULL,
  submission_key uuid NOT NULL,
  form_id text NOT NULL,
  form_version text NOT NULL,
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers)='object'),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','reviewed','needs_changes')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((buyer_id IS NULL AND scope='owner') OR (buyer_id IS NOT NULL AND scope='buyer:' || buyer_id::text)),
  UNIQUE(scope,submission_key)
);
CREATE INDEX IF NOT EXISTS vr_intake_submissions_buyer_created ON vr_intake_submissions(buyer_id,created_at DESC);
-- Backend-only table. No anonymous browser or public role grants.
REVOKE ALL ON vr_intake_submissions FROM PUBLIC;
