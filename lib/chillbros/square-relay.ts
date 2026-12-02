import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

// Square relay: lets the owner's other apps (BookedUp, SA Fix List) take card
// payments into this app's Square account without ever holding its token.
// The token stays here; callers send a shared secret and one of a few allowed
// Square calls, and get Square's answer back. Money can only flow INTO this
// account: there is no refund, payout, customer or catalog access.
//
// Env (server-side):
//   SQUARE_RELAY_SECRET        shared secret the other apps send as a Bearer token (32+ chars)
//   SQUARE_RELAY_RETURN_HOSTS  optional comma list of extra hosts allowed as checkout return URLs
// Uses the same SQUARE_ACCESS_TOKEN / SQUARE_LOCATION_ID / SQUARE_ENVIRONMENT as the portal checkout.

const API_VERSION = "2025-01-23";
const DEFAULT_RETURN_HOSTS = ["sa-ppf-wrap-quotes.vercel.app", "sa-fix-list.vercel.app"];
const MAX_CENTS = 5_000_000; // $50,000 per link

type RelayResult = { status: number; body: Record<string, unknown> };

function config() {
  const accessToken = String(process.env.SQUARE_ACCESS_TOKEN || "").trim();
  const locationId = String(process.env.SQUARE_LOCATION_ID || "").trim();
  const sandbox = String(process.env.SQUARE_ENVIRONMENT || "").trim().toLowerCase() === "sandbox";
  const secret = String(process.env.SQUARE_RELAY_SECRET || "").trim();
  const extra = String(process.env.SQUARE_RELAY_RETURN_HOSTS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return { accessToken, locationId, secret, hosts: [...DEFAULT_RETURN_HOSTS, ...extra], base: sandbox ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com" };
}

const digest = (v: string) => createHash("sha256").update(v).digest();
export function relayAuthorized(header: string | null) {
  const { secret } = config();
  if (secret.length < 32 || !header || !header.startsWith("Bearer ")) return false;
  return timingSafeEqual(digest(header.slice(7)), digest(secret));
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;

function returnUrlOk(url: unknown, hosts: string[]) {
  if (url === undefined) return true;
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && hosts.includes(u.hostname.toLowerCase());
  } catch { return false; }
}

/**
 * Validates one relayed call and rewrites it to this account's location.
 * Allowed: GET merchants/me, GET locations/<any> (answers with this location),
 * GET orders/<id>, GET payments/<id>, POST online-checkout/payment-links (quick pay only).
 */
export function planRelayCall(input: unknown): { ok: true; method: "GET" | "POST"; path: string; payload?: unknown } | { ok: false; error: string } {
  const { locationId, hosts } = config();
  if (!input || typeof input !== "object") return { ok: false, error: "bad_request" };
  const { method, path, payload } = input as { method?: unknown; path?: unknown; payload?: unknown };
  if (typeof path !== "string") return { ok: false, error: "bad_path" };
  if (method === "GET") {
    if (path === "/v2/merchants/me") return { ok: true, method, path };
    const loc = path.match(/^\/v2\/locations\/([^/]+)$/);
    if (loc && ID.test(decodeURIComponent(loc[1]))) return { ok: true, method, path: `/v2/locations/${encodeURIComponent(locationId)}` };
    const doc = path.match(/^\/v2\/(orders|payments)\/([^/]+)$/);
    if (doc && ID.test(decodeURIComponent(doc[2]))) return { ok: true, method, path };
    return { ok: false, error: "path_not_allowed" };
  }
  if (method === "POST" && path === "/v2/online-checkout/payment-links") {
    const p = payload as { idempotency_key?: unknown; quick_pay?: { name?: unknown; price_money?: { amount?: unknown; currency?: unknown } }; checkout_options?: { redirect_url?: unknown; allow_tipping?: unknown }; payment_note?: unknown } | undefined;
    const amount = p?.quick_pay?.price_money?.amount;
    if (!p || typeof p.idempotency_key !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(p.idempotency_key)) return { ok: false, error: "bad_idempotency_key" };
    if (typeof p.quick_pay?.name !== "string" || !p.quick_pay.name.trim()) return { ok: false, error: "bad_name" };
    if (!Number.isInteger(amount) || (amount as number) < 100 || (amount as number) > MAX_CENTS) return { ok: false, error: "bad_amount" };
    if (p.quick_pay.price_money?.currency !== "USD") return { ok: false, error: "bad_currency" };
    if (!returnUrlOk(p.checkout_options?.redirect_url, hosts)) return { ok: false, error: "bad_redirect" };
    return {
      ok: true, method, path,
      payload: {
        idempotency_key: p.idempotency_key,
        quick_pay: { name: p.quick_pay.name.slice(0, 255), price_money: { amount, currency: "USD" }, location_id: locationId },
        checkout_options: { allow_tipping: false, ...(p.checkout_options?.redirect_url ? { redirect_url: p.checkout_options.redirect_url } : {}) },
        ...(typeof p.payment_note === "string" ? { payment_note: p.payment_note.slice(0, 500) } : {}),
      },
    };
  }
  return { ok: false, error: "method_not_allowed" };
}

export async function relaySquareCall(authHeader: string | null, input: unknown): Promise<RelayResult> {
  const { accessToken, locationId, base } = config();
  if (!relayAuthorized(authHeader)) return { status: 401, body: { error: "unauthorized" } };
  if (!accessToken || !locationId) return { status: 503, body: { error: "square_not_configured" } };
  const plan = planRelayCall(input);
  if (!plan.ok) return { status: 400, body: { error: plan.error } };
  const response = await fetch(base + plan.path, {
    method: plan.method,
    headers: { Authorization: `Bearer ${accessToken}`, "Square-Version": API_VERSION, "Content-Type": "application/json" },
    body: plan.payload === undefined ? undefined : JSON.stringify(plan.payload),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, body };
}
