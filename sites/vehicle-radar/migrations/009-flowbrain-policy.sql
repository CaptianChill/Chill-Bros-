CREATE TABLE IF NOT EXISTS vr_flowbrain_policy (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  policy jsonb NOT NULL CHECK (jsonb_typeof(policy)='object'),
  approved_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON vr_flowbrain_policy FROM PUBLIC;
