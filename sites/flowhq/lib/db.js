import { neon } from '@neondatabase/serverless';

let client;
export function sql() {
  if (!process.env.DATABASE_URL) throw Object.assign(Error('FlowBuilt storage is not connected yet.'), { status: 503 });
  client ||= neon(process.env.DATABASE_URL);
  return client;
}
// q('SELECT ... WHERE id=$1', id) -> rows
export const q = (text, ...values) => sql()(text, values);
export const one = async (text, ...values) => (await q(text, ...values))[0];

const NOW = `to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id serial PRIMARY KEY,email text UNIQUE NOT NULL,name text NOT NULL,salt text NOT NULL,password_hash text NOT NULL,role text NOT NULL CHECK(role IN('owner','rep','client')),client_id integer,active integer NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS clients(id serial PRIMARY KEY,name text NOT NULL,rep_id integer REFERENCES users(id),status text NOT NULL DEFAULT 'prospect',updated_at text DEFAULT ${NOW});
CREATE TABLE IF NOT EXISTS sessions(token_hash text PRIMARY KEY,user_id integer REFERENCES users(id),expires_at bigint NOT NULL);
CREATE TABLE IF NOT EXISTS invites(token_hash text PRIMARY KEY,role text NOT NULL,client_id integer REFERENCES clients(id),email text NOT NULL,expires_at bigint NOT NULL,used_at text);
CREATE TABLE IF NOT EXISTS messages(id serial PRIMARY KEY,client_id integer NOT NULL REFERENCES clients(id),sender_id integer NOT NULL REFERENCES users(id),target text NOT NULL,subject text NOT NULL,body text NOT NULL,approval integer NOT NULL DEFAULT 0,decision text NOT NULL DEFAULT 'pending',created_at text DEFAULT ${NOW});
CREATE TABLE IF NOT EXISTS message_views(message_id integer REFERENCES messages(id),user_id integer REFERENCES users(id),created_at text DEFAULT ${NOW},PRIMARY KEY(message_id,user_id));
CREATE TABLE IF NOT EXISTS intakes(id serial PRIMARY KEY,client_id integer REFERENCES clients(id),user_id integer REFERENCES users(id),form_id text NOT NULL,version text NOT NULL,answers text NOT NULL,nonce text NOT NULL,created_at text DEFAULT ${NOW},UNIQUE(user_id,nonce));
CREATE TABLE IF NOT EXISTS events(id serial PRIMARY KEY,client_id integer REFERENCES clients(id),kind text NOT NULL,subject text NOT NULL,attention integer NOT NULL DEFAULT 0,created_at text DEFAULT ${NOW});
CREATE TABLE IF NOT EXISTS preferences(user_id integer PRIMARY KEY REFERENCES users(id),seen_event integer NOT NULL DEFAULT 0,notify_open integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS policies(id serial PRIMARY KEY,policy text NOT NULL,created_at text DEFAULT ${NOW});
CREATE TABLE IF NOT EXISTS login_attempts(key text NOT NULL,at bigint NOT NULL);
CREATE INDEX IF NOT EXISTS login_attempts_key ON login_attempts(key,at);
ALTER TABLE events ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'staff';
CREATE TABLE IF NOT EXISTS client_access_codes(token_hash text PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id),pin_hash text NOT NULL,expires_at timestamptz NOT NULL,attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),used_at timestamptz);
CREATE INDEX IF NOT EXISTS client_access_codes_user ON client_access_codes(user_id,expires_at);
CREATE TABLE IF NOT EXISTS password_resets(token_hash text PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id),expires_at bigint NOT NULL,used_at text);
CREATE TABLE IF NOT EXISTS leads(id serial PRIMARY KEY,name text NOT NULL,trade text NOT NULL DEFAULT '',phone text NOT NULL DEFAULT '',address text NOT NULL DEFAULT '',rating real,reviews integer NOT NULL DEFAULT 0,lane text NOT NULL DEFAULT 'no_site',need text NOT NULL DEFAULT 'website',stage text NOT NULL DEFAULT 'new',plan text NOT NULL DEFAULT '',setup_cents integer NOT NULL DEFAULT 0,monthly_cents integer NOT NULL DEFAULT 0,notes text NOT NULL DEFAULT '',source text NOT NULL DEFAULT '',client_id integer REFERENCES clients(id),created_at text DEFAULT ${NOW},updated_at text DEFAULT ${NOW},closed_at text);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'prospect';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS website text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_name text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS score text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS summary text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source_system text NOT NULL DEFAULT 'manual';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source_ref text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS dnc integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_client integer REFERENCES clients(id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS grade integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS tier text NOT NULL DEFAULT 'hold';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS signal_at text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS verified integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS graded_at text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS qualification text NOT NULL DEFAULT '{}';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS complete integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS research text NOT NULL DEFAULT '{}';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS research_ready integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS research_valid_until timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS fit text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS fits text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS benefit text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leads_fit ON leads(kind,fit,stage);
ALTER TABLE clients ADD COLUMN IF NOT EXISTS brand_color text NOT NULL DEFAULT '';
ALTER TABLE clients ADD COLUMN IF NOT EXISTS brand_logo text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS bot_runs(id serial PRIMARY KEY,bot text NOT NULL,detail text NOT NULL,created_at text DEFAULT ${NOW});
ALTER TABLE leads ADD COLUMN IF NOT EXISTS site_status text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS site_finding text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS site_checked_at timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS target text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS target_score integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS finding text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS web_search_at timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS vet_score integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS vetted integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS rep_id integer;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS next_at text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS referred_by text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS lost_reason text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leads_next_at ON leads(next_at) WHERE next_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS lead_moves(id serial PRIMARY KEY,lead_id integer NOT NULL,from_stage text NOT NULL DEFAULT '',to_stage text NOT NULL,at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS lead_moves_at ON lead_moves(at);
CREATE INDEX IF NOT EXISTS leads_rep_idx ON leads(rep_id);
CREATE INDEX IF NOT EXISTS leads_target ON leads(kind,target,target_score);
CREATE TABLE IF NOT EXISTS partners(id serial PRIMARY KEY,name text NOT NULL,business text NOT NULL,phone text NOT NULL DEFAULT '',email text NOT NULL DEFAULT '',about text NOT NULL DEFAULT '',status text NOT NULL DEFAULT 'new',created_at text DEFAULT ${NOW});
CREATE TABLE IF NOT EXISTS outreach_log(id serial PRIMARY KEY,lead_id integer NOT NULL REFERENCES leads(id),campaign text NOT NULL,channel text NOT NULL,step integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS outreach_lead ON outreach_log(lead_id,campaign);
CREATE TABLE IF NOT EXISTS bot_settings(key text PRIMARY KEY,value text NOT NULL);
CREATE TABLE IF NOT EXISTS bot_schedules(bot text PRIMARY KEY,mode text NOT NULL DEFAULT 'off',hour integer NOT NULL DEFAULT 6,dow integer NOT NULL DEFAULT 1,last_run text);
CREATE TABLE IF NOT EXISTS payments(id text PRIMARY KEY,kind text NOT NULL,product text NOT NULL,amount_cents integer NOT NULL DEFAULT 0,status text NOT NULL,buyer_email text NOT NULL DEFAULT '',note text NOT NULL DEFAULT '',client_id integer REFERENCES clients(id),created_at text DEFAULT ${NOW},updated_at text DEFAULT ${NOW});
CREATE UNIQUE INDEX IF NOT EXISTS leads_source ON leads(source_system,source_ref);
CREATE INDEX IF NOT EXISTS leads_kind_stage ON leads(kind,stage);
`;
// Who can see an activity item (events.audience): all, staff (owner+salesperson), owner_client, owner. See AUDIENCE in api/index.js.
// Existing rows default to 'staff' so nothing old becomes visible to clients.
