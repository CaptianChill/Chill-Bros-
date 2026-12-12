import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { productFor, squareSigOk } from '../lib/square.js';
// FlowHQ / FlowFix checkouts are recorded; Chill Pros invoice notes are ignored.
assert.equal(productFor('FlowHQ Business Audit $25'), 'Business Audit');
assert.equal(productFor('FlowHQ Launch setup $599'), 'Launch setup');
assert.equal(productFor('FlowFix List 10-lead pack'), 'FlowFix lead pack');
assert.equal(productFor('FlowFix List founding monthly $99'), 'FlowFix List');
assert.equal(productFor('FlowHQ Growth Starter Pack $99'), 'Growth Starter Pack');
assert.equal(productFor('FlowHQ Website Essentials setup $299'), 'Website Essentials setup');
assert.equal(productFor('FlowHQ Google profile optimization $99'), 'Google profile tune-up');
assert.equal(productFor('FlowHQ Launch setup $399'), 'Launch setup');
assert.equal(productFor('FlowBuilt Get Found on Google $199'), 'Get Found on Google');
assert.equal(productFor('FlowBuilt Get Found on Google founding $149'), 'Get Found on Google');
assert.equal(productFor('FlowBuilt Get Found Package (Google fix + one-page website) $499'), 'Get Found Package');
assert.equal(productFor('FlowBuilt Website Refresh $799'), 'Website Refresh');
assert.equal(productFor('FlowBuilt Keep It Fresh $99/mo'), 'Keep It Fresh');
assert.equal(productFor('Get Found on Google $199'), null); // must name FlowBuilt, so Chill Pros sales on the same Square account are ignored
assert.equal(productFor('I-016 · Shiro Japanese Bistro'), null);
assert.equal(productFor(''), null);
// Square signature = base64 HMAC-SHA256(key, notification URL + raw body)
const key = 'test-key', url = 'https://flowhq-orpin.vercel.app/api/square/webhook', body = '{"type":"payment.updated"}';
const sig = createHmac('sha256', key).update(url + body).digest('base64');
assert.ok(squareSigOk(key, url, body, sig));
assert.ok(!squareSigOk(key, url, body + ' ', sig));
assert.ok(!squareSigOk('', url, body, sig));
assert.ok(!squareSigOk(key, url, body, undefined));
console.log('payments webhook tests: 20 passed');
