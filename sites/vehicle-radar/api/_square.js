// This app deliberately has no production Square host or platform-token fallback.
export const SQUARE_HOST = 'https://connect.squareupsandbox.com';
export function merchantFor(buyerId) {
  let entries;
  try { entries = JSON.parse(process.env.SQUARE_SANDBOX_MERCHANTS_JSON || '{}'); } catch { return null; }
  const entry = entries[String(buyerId)];
  if (!entry || !['access_token', 'location_id', 'merchant_id'].every(key => typeof entry[key] === 'string' && entry[key].length > 0)) return null;
  return entry;
}
export async function squareRequest(merchant, path, payload) {
  const response = await fetch(SQUARE_HOST + path, {
    method: payload ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${merchant.access_token}`, 'Content-Type': 'application/json', 'Square-Version': '2026-11-18' },
    ...(payload ? { body: JSON.stringify(payload) } : {}), signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok || data.errors?.length) throw new Error('Square sandbox request failed.');
  return data;
}
export async function verifyMerchant(merchant) {
  const [identity, location] = await Promise.all([
    squareRequest(merchant, '/v2/merchants/me'),
    squareRequest(merchant, '/v2/locations/' + encodeURIComponent(merchant.location_id)),
  ]);
  return identity.merchant?.id === merchant.merchant_id && location.location?.merchant_id === merchant.merchant_id && location.location?.status === 'ACTIVE' && location.location?.currency === 'USD';
}
