import test from 'node:test';
import assert from 'node:assert/strict';
import { assessOpportunity, sanitizeResearch, OPPORTUNITY_VERSION } from '../lib/opportunity-readiness.js';

const now = new Date('2026-12-04T18:00:00Z');
const evidence = {
  version: OPPORTUNITY_VERSION, status: 'verified', checked_at: '2026-12-04', expires_at: '2026-12-07T18:00:00Z',
  signal_type: 'public_project', identity_verified: true,
  source_url: 'https://www.tdlr.texas.gov/TABS/Projects/TABS2025011323',
  contact_source_url: 'https://www.tdlr.texas.gov/TABS/Projects/TABS2025011323',
  facts: [{ text: 'The project record identifies commercial kitchen construction.', source_url: 'https://www.tdlr.texas.gov/TABS/Projects/TABS2025011323' }],
  fit_reason: 'Commercial kitchen construction is relevant to cooking-equipment service discovery.',
  next_step: 'Owner reviews the record and asks whether contractor selection is still open.',
  discovery_gaps: ['Current unfilled need and budget are not confirmed.', 'Contact permission and sharing basis require review.'],
  verified_by: 'Source-check bot / primary-record review',
};
const lead = { name: 'QA public project', category: 'Cooking equipment', phone: '2105550123', email: '', dnc: 0, tier: 'hold', stage: 'new', research: evidence };
const assess = patch => assessOpportunity({ ...lead, ...patch }, now);
const research = patch => assess({ research: { ...evidence, ...patch } });

test('verified public project is a prospect, never a close-ready claim', () => {
  const result = assess({});
  assert.equal(result.ready, true); assert.equal(result.label, 'Verified project prospect');
  assert.equal(result.complete, undefined); assert.equal(result.close_ready, undefined);
  assert.ok(result.research.discovery_gaps.some(gap => gap.includes('not confirmed')));
});
test('explicit requests and business-fit signals receive distinct truthful labels', () => {
  assert.equal(research({ signal_type: 'explicit_request' }).label, 'Verified public request');
  assert.equal(research({ signal_type: 'business_fit' }).label, 'Verified business prospect');
  assert.equal(research({ signal_type: 'inferred_job' }).ready, false);
});
test('a score or source verified flag alone is not research readiness', () => {
  assert.equal(assess({ research: null, grade: 100, verified: 1 }).ready, false);
});
test('missing named identity/category or valid contact route blocks readiness', () => {
  for (const patch of [{ name: '' }, { category: '', trade: '' }, { phone: '', email: '' }, { phone: '21055501234' }, { phone: '2105550123 extension 55' }]) assert.equal(assess(patch).ready, false);
  assert.equal(assess({ phone: '', email: 'owner@business.org' }).ready, true);
  assert.equal(assess({ phone: '+1 (210) 555-0123' }).ready, true);
});
test('DNC, suppression, duplicate and terminal states cannot be ready', () => {
  for (const dnc of [1, true, '1', 'blocked']) assert.equal(assess({ dnc }).ready, false);
  assert.equal(assess({ dnc: '0' }).ready, true);
  for (const tier of ['blocked', 'dupe', ' BLOCKED ']) assert.equal(assess({ tier }).ready, false);
  for (const stage of ['dead', 'lost', 'won', 'closed', 'sent', 'archived', 'cancelled']) assert.equal(assess({ stage }).ready, false);
});
test('unreviewed research and non-boolean identity attestation remain unready', () => {
  for (const status of ['needs_review', '', 'VERIFIED', true]) assert.equal(research({ status }).ready, false);
  for (const identity_verified of [false, 'true', 1, undefined]) assert.equal(research({ identity_verified }).ready, false);
});
test('checked date must be a valid ISO day, no older than seven days and not future', () => {
  assert.equal(research({ checked_at: '2026-11-27' }).ready, true);
  for (const checked_at of ['2026-11-26', '2026-12-05', '2026-02-30', '2026-99-99', '2026-12-04T00:00:00Z', '']) assert.equal(research({ checked_at }).ready, false, checked_at);
});
test('expiry must be an actual future ISO instant', () => {
  for (const expires_at of ['2026-12-04T18:00:00Z', '2026-12-03T18:00:00Z', '2026-12-07', '2026-02-30T18:00:00Z', '2026-12-07T24:00:00Z', '2026-12-07T18:61:00Z', '']) assert.equal(research({ expires_at }).ready, false, expires_at);
  assert.equal(research({ expires_at: '2026-12-04T13:00:00-06:00' }).ready, true);
  assert.equal(research({ expires_at: '2026-12-04T19:00:00.001Z' }).ready, true);
});
test('both primary provenance and contact provenance need public HTTPS URLs', () => {
  for (const url of ['', 'http://www.tdlr.texas.gov/project', 'https://localhost/project', 'https://127.0.0.1/project', 'https://2130706433/project', 'https://[::1]/project', 'https://project.internal/a', 'https://example.com/a', 'https://user:password@www.tdlr.texas.gov/a']) {
    assert.equal(research({ source_url: url }).ready, false, url);
    assert.equal(research({ contact_source_url: url }).ready, false, url);
  }
});
test('each fact must be affirmative and independently sourced', () => {
  for (const facts of [[], [{ text: '', source_url: evidence.source_url }], [{ text: 'Unknown', source_url: evidence.source_url }], [{ text: 'Customer budget is not confirmed', source_url: evidence.source_url }], [{ text: 'Record lists construction', source_url: '' }], [null]]) assert.equal(research({ facts }).ready, false);
  assert.equal(research({ facts: [...evidence.facts, { text: 'TBD', source_url: evidence.source_url }] }).ready, false);
});
test('fit, next step, identified gaps and verifier are required', () => {
  for (const patch of [{ fit_reason: '' }, { fit_reason: 'not confirmed' }, { next_step: 'Unknown' }, { verified_by: '' }, { discovery_gaps: [] }, { discovery_gaps: [''] }]) assert.equal(research(patch).ready, false);
});
test('malformed stored evidence fails closed without throwing', () => {
  for (const value of ['broken JSON', 'null', '[]', '4', [], 4, { facts: {} }, { discovery_gaps: {} }]) assert.doesNotThrow(() => assert.equal(assess({ research: value }).ready, false));
  assert.equal(assess({ research: JSON.stringify(evidence) }).ready, true);
  assert.equal(assessOpportunity(undefined, now).ready, false);
  assert.equal(assessOpportunity(lead, new Date('invalid')).ready, false);
});
test('sanitizer keeps known bounded fields, exact booleans and review states only', () => {
  const result = sanitizeResearch({ ...evidence, secret: 'drop', identity_verified: 'true', status: 'invented', next_step: 'x'.repeat(2000) });
  assert.equal(result.secret, undefined); assert.equal(result.identity_verified, false); assert.equal(result.status, 'needs_review'); assert.equal(result.next_step.length, 1500);
  assert.equal(sanitizeResearch({}).version, OPPORTUNITY_VERSION);
  assert.throws(() => sanitizeResearch(null)); assert.throws(() => sanitizeResearch([]));
  assert.throws(() => sanitizeResearch({ facts: Array(21).fill({}) }));
  assert.throws(() => sanitizeResearch({ discovery_gaps: Array(31).fill('gap') }));
});
test('assessment does not mutate the lead or evidence', () => {
  const original = JSON.stringify(lead); assess({}); assert.equal(JSON.stringify(lead), original);
});
