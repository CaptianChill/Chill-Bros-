// No imports: unit tests load this without the database driver.
const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// A business's own services and prices, used as one-tap lines on an estimate.
// Stored in vr_business_settings.config.price_list as [{name, price_cents}].
export const PRICE_LIST_MAX = 60;
export function normalizePriceList(items) {
  if (!Array.isArray(items) || items.length > PRICE_LIST_MAX) return null;
  const out = [], seen = new Set();
  for (const item of items) {
    const name = clean(item?.name, 120), price = item?.price_cents;
    if (!name && (price === '' || price == null)) continue; // blank row in the editor
    if (!name || !Number.isSafeInteger(price) || price < 0 || price > 100000000) return null;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key); out.push({ name, price_cents: price });
  }
  return out;
}
