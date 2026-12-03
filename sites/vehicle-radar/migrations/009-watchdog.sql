-- Watchdog (2026-12-02): one row per problem the watchdog found, so the owner is told once when it starts,
-- reminded while it lasts, and told when it clears. Plus a retry counter for failed messages.
CREATE TABLE IF NOT EXISTS vr_watch_events (
 key text PRIMARY KEY, level text NOT NULL CHECK(level IN ('info','warn','critical')),
 title text NOT NULL, detail text NOT NULL DEFAULT '', repair text NOT NULL DEFAULT '',
 first_seen timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz, notified_at timestamptz
);
CREATE INDEX IF NOT EXISTS vr_watch_events_open_idx ON vr_watch_events(last_seen DESC) WHERE resolved_at IS NULL;
-- How many times the watchdog re-sent a failed message (kept apart from the outbox table so it never changes).
CREATE TABLE IF NOT EXISTS vr_message_retries (message_id bigint PRIMARY KEY, attempts integer NOT NULL DEFAULT 0, last_at timestamptz NOT NULL DEFAULT now());
