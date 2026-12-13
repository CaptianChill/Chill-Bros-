// node tests/playbooks.test.mjs — one-button delivery playbooks (pure, no DB).
import assert from 'node:assert/strict';
import { OFFERS, buildJob, checkReport, drafts, onePageSite, monthTasks, addBizDays } from '../lib/playbooks.js';
const info = { business: 'Sample HVAC Co', trade: 'HVAC', city: 'San Antonio, TX', phone: '(210) 555-0100', services: 'AC repair, AC install' };
for (const k of Object.keys(OFFERS)) assert.ok(buildJob(k, info, '2026-12-07', {}).steps.length > 1, k);
const d = drafts(info);
assert.ok(d.description.length <= 750 && !/https?:|www\./i.test(d.description), 'description follows Google rules');
assert.ok(!/free|discount|gift/i.test(d.reviewAsk), 'review ask offers no incentive');
assert.equal(checkReport(info, { profile: 'yes', found: 'no', site: 'no' }, 0).offer, 'package');
assert.equal(checkReport(info, { profile: 'yes', found: 'no' }, 0).offer, 'gfound');
assert.equal(checkReport(info, { profile: 'yes', site: 'yes', siteok: 'no' }, 0).offer, 'refresh');
assert.equal(checkReport(info, {}, 5).offer, 'gfound');
assert.match(checkReport(info, { found: 'no' }, 2).price, /\$99 \(founding/);
assert.match(checkReport(info, { found: 'no' }, 0).price, /^\$125$/);
assert.ok(!onePageSite({ ...info, business: '<script>x</script>' }).includes('<script>x'), 'site escapes input');
assert.equal(addBizDays('2026-12-11', 1), '2026-12-14');
assert.ok(monthTasks('fresh', info, '2026-12-07', 2).length >= 12);
console.log('playbooks ok');
