-- Owner console: which quote requests the owner has opened. A lead with no row here shows as NEW in the console.
CREATE TABLE IF NOT EXISTS vr_lead_reviews (
 lead_id integer PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
 reviewed_at timestamptz NOT NULL DEFAULT now()
);
