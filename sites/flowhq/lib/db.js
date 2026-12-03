import { neon } from '@neondatabase/serverless';

let client;
export function sql() {
  if (!process.env.DATABASE_URL) throw Object.assign(Error('FlowHQ storage is not connected yet.'), { status: 503 });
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
CREATE TABLE IF NOT EXISTS password_resets(token_hash text PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id),expires_at bigint NOT NULL,used_at text);
`;
// Who can see an activity item (events.audience): all, staff (owner+salesperson), owner_client, owner. See AUDIENCE in api/index.js.
// Existing rows default to 'staff' so nothing old becomes visible to clients.
