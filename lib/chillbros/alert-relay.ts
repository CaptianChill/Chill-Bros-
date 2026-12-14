import { createHash, timingSafeEqual } from "node:crypto";

// Alert relay: lets BookedUp send lead/booking alerts through this app's existing
// Gmail sender and owner phone push, so BookedUp needs no email or text provider
// of its own. Callers send a shared secret and one alert; this file only checks
// and shapes it (app/api/alert-relay/route.ts sends it).
//
// Two kinds only:
//   owner: goes to COMPANY_MAIN_EMAIL (never a caller-chosen address) + owner phone push.
//   shop:  goes to one shop's email address (a BookedUp client), email only.
// Customer messages are NOT relayed: they would arrive from the Chill Pros inbox.
//
// Env (server-side): ALERT_RELAY_SECRET  shared secret, 32+ chars.

const digest = (v: string) => createHash("sha256").update(v).digest();
export function alertRelayAuthorized(header: string | null, secret = String(process.env.ALERT_RELAY_SECRET || "").trim()) {
  if (secret.length < 32 || !header || !header.startsWith("Bearer ")) return false;
  return timingSafeEqual(digest(header.slice(7)), digest(secret));
}

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\r\n]+/g, " ").trim().slice(0, max) : "");

export type AlertPlan =
  | { ok: true; kind: "owner" | "shop"; to: string | null; subject: string; text: string; html?: string; push: { title: string; message: string } | null }
  | { ok: false; error: string };

export function planAlert(input: unknown): AlertPlan {
  if (!input || typeof input !== "object") return { ok: false, error: "bad_request" };
  const p = input as { kind?: unknown; to?: unknown; subject?: unknown; text?: unknown; html?: unknown };
  const subject = clean(p.subject, 200);
  const text = typeof p.text === "string" ? p.text.slice(0, 5000) : "";
  const html = typeof p.html === "string" && p.html.length <= 60000 ? p.html : undefined;
  if (!subject || !text.trim()) return { ok: false, error: "bad_message" };
  if (p.kind === "owner") {
    return { ok: true, kind: "owner", to: null, subject: "BookedUp: " + subject, text, html, push: { title: "BookedUp", message: subject } };
  }
  if (p.kind === "shop") {
    const to = clean(p.to, 200).toLowerCase();
    if (!EMAIL.test(to)) return { ok: false, error: "bad_recipient" };
    return { ok: true, kind: "shop", to, subject, text, html, push: null };
  }
  return { ok: false, error: "kind_not_allowed" };
}
