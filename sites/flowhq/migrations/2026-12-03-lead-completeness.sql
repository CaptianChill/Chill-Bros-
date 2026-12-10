-- Additive change. Existing imports remain intact and require evidence review.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS qualification text NOT NULL DEFAULT '{}';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS complete integer NOT NULL DEFAULT 0;
