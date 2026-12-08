-- Sales system: next-step dates, referrals, not-now reasons, stage history for the weekly scorecard.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS next_at text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS referred_by text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS lost_reason text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leads_next_at ON leads(next_at) WHERE next_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS lead_moves(id serial PRIMARY KEY,lead_id integer NOT NULL,from_stage text NOT NULL DEFAULT '',to_stage text NOT NULL,at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS lead_moves_at ON lead_moves(at);
