// Square for card payments. Two kinds of Square accounts are used:
//   - each shop's own account (customers pay the shop for estimates and invoices), and
//   - BookedUp's own account (shops pay BookedUp for their plan).
//
// SQUARE_ENV picks the mode. Anything other than the exact word "production" stays in the Square
// sandbox (test cards, no real money). Real money only moves after the owner sets SQUARE_ENV=production
// and adds production credentials:
//   sandbox:    SQUARE_SANDBOX_MERCHANTS_JSON, SQUARE_SANDBOX_WEBHOOK_SIGNATURE_KEY, SQUARE_SANDBOX_WEBHOOK_URL, BOOKEDUP_SQUARE_SANDBOX_JSON
//   production: SQUARE_MERCHANTS_JSON,         SQUARE_WEBHOOK_SIGNATURE_KEY,         SQUARE_WEBHOOK_URL,         BOOKEDUP_SQUARE_JSON
// *_MERCHANTS_JSON = {"<shop id>": {"access_token","location_id","merchant_id", optional "webhook_signature_key"}}
// BOOKEDUP_SQUARE*_JSON = {"access_token","location_id","merchant_id", optional "webhook_signature_key"}
// A merchant's own webhook_signature_key is for a shop whose Square app sends its own webhooks.
export const squareEnv = () => (process.env.SQUARE_ENV === 'production' ? 'production' : 'sandbox');
export const isLive = () => squareEnv() === 'production';
export const squareHost = () => (isLive() ? 'https://connect.squareup.com' : 'https://connect.squareupsandbox.com');
// Kept for older imports and tests: the sandbox host.
export const SQUARE_HOST = 'https://connect.squareupsandbox.com';
const env = (live, sandbox) => process.env[isLive() ? live : sandbox];

const validMerchant = (entry) => entry && typeof entry === 'object' && ['access_token', 'location_id', 'merchant_id'].every((key) => typeof entry[key] === 'string' && entry[key].length > 0);
function parse(text) { try { return JSON.parse(text || '{}'); } catch { return {}; } }

export function merchants() {
  const entries = parse(env('SQUARE_MERCHANTS_JSON', 'SQUARE_SANDBOX_MERCHANTS_JSON'));
  return Object.fromEntries(Object.entries(entries).filter(([, v]) => validMerchant(v)));
}
export function merchantFor(buyerId) { return merchants()[String(buyerId)] || null; }
// BookedUp's own Square account, used only to bill shops.
// BOOKEDUP_SQUARE*_JSON wins. In production it can instead be the same Square account the Chill Pros app
// and SA Fix List use: SQUARE_ACCESS_TOKEN (+ optional SQUARE_LOCATION_ID, default the account's main
// location). The merchant id is then read from Square itself, so only the token has to be set.
function platformEntry() {
  const entry = parse(env('BOOKEDUP_SQUARE_JSON', 'BOOKEDUP_SQUARE_SANDBOX_JSON'));
  if (validMerchant(entry)) return entry;
  if (!isLive()) return null;
  const token = String(process.env.SQUARE_ACCESS_TOKEN || '').trim();
  if (token) return { access_token: token, location_id: (process.env.SQUARE_LOCATION_ID || '').trim(), merchant_id: (process.env.SQUARE_MERCHANT_ID || '').trim(), shared: true };
  // Relay mode: the Chill Pros app holds the Square token and makes the call for us (POST /api/square-relay
  // with a shared secret). This app never sees the token; access_token here is only a cache key.
  const relayUrl = String(process.env.SQUARE_RELAY_URL || '').trim();
  const relaySecret = String(process.env.SQUARE_RELAY_SECRET || '').trim();
  if (!/^https:\/\//.test(relayUrl) || relaySecret.length < 32) return null;
  return { access_token: 'relay:' + relayUrl, relay_url: relayUrl, relay_secret: relaySecret, location_id: '', merchant_id: '', shared: true, relay: true };
}
// Fully known account (ids included) or null. Sync: used where ids must already be known.
export function platformMerchant() {
  const entry = platformEntry();
  return entry && validMerchant(entry) ? entry : (platformResolved && platformResolved.access_token === entry?.access_token ? platformResolved : null);
}
let platformResolved = null;
// Same, but fills in the location and merchant ids from Square when only the token is set.
export async function resolvePlatformMerchant() {
  const entry = platformEntry();
  if (!entry) return null;
  if (validMerchant(entry)) return entry;
  if (platformResolved && platformResolved.access_token === entry.access_token) return platformResolved;
  const { location } = await squareRequest(entry, '/v2/locations/' + encodeURIComponent(entry.location_id || 'main'));
  if (!location?.id || !location.merchant_id) return null;
  platformResolved = { ...entry, location_id: location.id, merchant_id: location.merchant_id };
  return platformResolved;
}
export const platformConfigured = () => Boolean(platformEntry());
export function webhookConfig() {
  return { key: env('SQUARE_WEBHOOK_SIGNATURE_KEY', 'SQUARE_SANDBOX_WEBHOOK_SIGNATURE_KEY') || '', url: env('SQUARE_WEBHOOK_URL', 'SQUARE_SANDBOX_WEBHOOK_URL') || '' };
}
// Every signature key a webhook may be signed with (the main one, plus any per-account key).
export function webhookKeys() {
  const keys = [webhookConfig().key, ...Object.values(merchants()).map((m) => m.webhook_signature_key), platformMerchant()?.webhook_signature_key];
  return [...new Set(keys.filter((k) => typeof k === 'string' && k))];
}
// Online card payments can be offered for this shop: credentials + a webhook URL to send results to.
export const shopPaymentsReady = (buyerId) => Boolean(merchantFor(buyerId) && webhookConfig().url && webhookKeys().length);
// BookedUp bills are confirmed by asking Square when the shop comes back from checkout, so the shared
// account works without its own webhook; a webhook, when set, is a second confirmation.
export const platformPaymentsReady = () => Boolean(platformEntry() && (platformEntry().shared || (webhookConfig().url && webhookKeys().length)));

export async function squareRequest(merchant, path, payload) {
  const response = merchant.relay ? await fetch(merchant.relay_url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${merchant.relay_secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: payload ? 'POST' : 'GET', path, ...(payload ? { payload } : {}) }), signal: AbortSignal.timeout(20000),
  }) : await fetch(squareHost() + path, {
    method: payload ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${merchant.access_token}`, 'Content-Type': 'application/json', 'Square-Version': '2026-11-18' },
    ...(payload ? { body: JSON.stringify(payload) } : {}), signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok || data.errors?.length) throw new Error(`Square ${squareEnv()} request failed.`);
  return data;
}
export async function verifyMerchant(merchant) {
  const [identity, location] = await Promise.all([
    squareRequest(merchant, '/v2/merchants/me'),
    squareRequest(merchant, '/v2/locations/' + encodeURIComponent(merchant.location_id)),
  ]);
  return identity.merchant?.id === merchant.merchant_id && location.location?.merchant_id === merchant.merchant_id && location.location?.status === 'ACTIVE' && location.location?.currency === 'USD';
}
// Checkout pages Square may hand back. Anything else is refused.
export function checkoutUrlOk(url) {
  try {
    const u = new URL(url);
    const hosts = isLive() ? ['square.link', 'squareup.com', 'square.site'] : ['squareupsandbox.com', 'square.link', 'square.site'];
    return u.protocol === 'https:' && hosts.some((d) => u.hostname === d || u.hostname.endsWith('.' + d));
  } catch { return false; }
}
// Creates a Square payment link. The name says TEST in the sandbox so nobody mistakes it for a real charge.
export async function createPaymentLink(merchant, { key, name, amount, note, redirect }) {
  const result = await squareRequest(merchant, '/v2/online-checkout/payment-links', {
    idempotency_key: key,
    quick_pay: { name: (isLive() ? '' : 'SANDBOX TEST — ') + name, price_money: { amount, currency: 'USD' }, location_id: merchant.location_id },
    checkout_options: { allow_tipping: false, ...(redirect ? { redirect_url: redirect } : {}) },
    payment_note: note,
  });
  const link = result.payment_link;
  if (!link?.url || !link.order_id || !checkoutUrlOk(link.url)) throw new Error('Invalid checkout response');
  return { url: link.url, order_id: link.order_id };
}
// Looks the order up at Square and returns its completed card payment, if any. Used when the customer
// comes back from checkout, so a missed webhook never leaves a paid bill showing as unpaid.
export async function completedPaymentForOrder(merchant, orderId) {
  const { order } = await squareRequest(merchant, '/v2/orders/' + encodeURIComponent(orderId));
  const paymentId = (order?.tenders || []).map((t) => t.payment_id).find(Boolean);
  if (!paymentId) return null;
  const { payment } = await squareRequest(merchant, '/v2/payments/' + encodeURIComponent(paymentId));
  return payment?.status === 'COMPLETED' ? payment : null;
}
