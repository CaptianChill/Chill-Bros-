// Public-source readiness is deliberately separate from customer-confirmed Complete.
// URL shape checks do not establish source ownership, demand, consent or reachability.
export const OPPORTUNITY_VERSION = '2026-12-04.1';
const SIGNAL_LABELS = {
  explicit_request: 'Verified public request',
  public_project: 'Verified project prospect',
  business_fit: 'Verified business prospect',
};
const TERMINAL = new Set(['dead', 'lost', 'won', 'closed', 'sent', 'archived', 'cancelled']);
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const known = value => Boolean(value) && !/\b(?:unknown|unverified|not verified|not confirmed|not found|unable to verify|cannot verify|not available|not publicly|tbd)\b|^n\/?a[.!]?$/i.test(value);

function publicHttps(value) {
  try {
    const u = new URL(value), host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && !u.username && !u.password && !u.port &&
      host.includes('.') && !host.includes(':') && !/^\d+(?:\.\d+){3}$/.test(host) &&
      !host.endsWith('.local') && !host.endsWith('.internal') && !host.endsWith('.localhost') &&
      !host.endsWith('.test') && !host.endsWith('.invalid') && !host.endsWith('.example') &&
      host !== 'example.com' && host !== 'example.org' && host !== 'example.net';
  } catch { return false; }
}

function isoDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const stamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? stamp : NaN;
}

function isoInstant(value) {
  const parts = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!parts || !Number.isFinite(isoDay(parts[1])) || +parts[2] > 23 || +parts[3] > 59 || +parts[4] > 59) return NaN;
  const zone = parts[5];
  if (zone !== 'Z' && (+zone.slice(1, 3) > 23 || +zone.slice(4, 6) > 59)) return NaN;
  return Date.parse(value);
}

export function sanitizeResearch(input) {
  if (typeof input === 'string') {
    if (input.length > 70000) throw Error('Research evidence is too large.');
    try { input = JSON.parse(input); } catch { throw Error('Research evidence must be valid JSON.'); }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Enter a research evidence object.');
  if (input.facts !== undefined && (!Array.isArray(input.facts) || input.facts.length > 20)) throw Error('Provide up to 20 sourced facts.');
  if (input.discovery_gaps !== undefined && (!Array.isArray(input.discovery_gaps) || input.discovery_gaps.length > 30)) throw Error('Provide up to 30 discovery gaps.');
  return {
    version: text(input.version, 40) || OPPORTUNITY_VERSION,
    checked_at: text(input.checked_at, 30),
    expires_at: text(input.expires_at, 50),
    status: input.status === 'verified' ? 'verified' : 'needs_review',
    signal_type: Object.hasOwn(SIGNAL_LABELS, input.signal_type) ? input.signal_type : '',
    identity_verified: input.identity_verified === true,
    source_url: text(input.source_url, 2048),
    contact_source_url: text(input.contact_source_url, 2048),
    facts: (input.facts || []).map(fact => ({ text: text(fact?.text, 1500), source_url: text(fact?.source_url, 2048) })),
    fit_reason: text(input.fit_reason, 1500),
    next_step: text(input.next_step, 1500),
    discovery_gaps: (input.discovery_gaps || []).map(gap => text(gap, 500)),
    verified_by: text(input.verified_by, 160),
  };
}

export function assessOpportunity(lead, now = new Date()) {
  lead = lead && typeof lead === 'object' && !Array.isArray(lead) ? lead : {};
  let research;
  try { research = sanitizeResearch(lead.research || {}); }
  catch { return { ready: false, label: 'Research needed', missing: ['Valid structured research evidence'], research: null }; }
  const missing = [], need = (ok, label) => { if (!ok) missing.push(label); };
  const nowMs = now instanceof Date ? now.getTime() : NaN;
  const today = Number.isFinite(nowMs) ? isoDay(now.toISOString().slice(0, 10)) : NaN;
  const checked = isoDay(research.checked_at), expires = isoInstant(research.expires_at);
  need(known(text(lead.name, 160)), 'Business or customer identity');
  need(Boolean(text(lead.category || lead.trade, 100)), 'Trade or service category');
  need(research.status === 'verified', 'Research reviewed and verified');
  need(research.identity_verified, 'Identity matched to the source');
  need(Object.hasOwn(SIGNAL_LABELS, research.signal_type), 'Evidence signal type');
  need(/^(?:1)?[2-9]\d{9}$/.test(String(lead.phone || '').replace(/\D/g, '')) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email || ''), 'Valid phone or email format');
  need(publicHttps(research.source_url), 'Public HTTPS primary signal source');
  need(publicHttps(research.contact_source_url), 'Public HTTPS contact source');
  need(Number.isFinite(today) && Number.isFinite(checked) && checked <= today && today - checked <= 7 * 86400000, 'Source checked within seven days, not in the future');
  need(Number.isFinite(nowMs) && Number.isFinite(expires) && expires > nowMs, 'Research expiry is a future ISO timestamp');
  need(research.facts.length > 0 && research.facts.every(fact => known(fact.text) && publicHttps(fact.source_url)), 'At least one affirmative, sourced fact; every fact needs valid evidence');
  need(known(research.fit_reason), 'Documented reason the service or offer fits');
  need(known(research.next_step), 'Specific next research or discovery step');
  need(research.discovery_gaps.length > 0 && research.discovery_gaps.every(Boolean), 'Explicit remaining discovery gaps');
  need(known(research.verified_by), 'Identified verifier');
  need(!lead.dnc || lead.dnc === '0', 'Not marked do-not-contact');
  need(!['blocked', 'dupe'].includes(String(lead.tier || '').toLowerCase().trim()), 'Suppression and duplicate checks cleared');
  need(!TERMINAL.has(String(lead.stage || '').toLowerCase().trim()), 'Opportunity is still open');
  return { ready: missing.length === 0, label: missing.length ? 'Research needed' : SIGNAL_LABELS[research.signal_type], missing, research };
}
