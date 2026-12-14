/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS harness transpiles the server module. */
/* Alert relay for BookedUp: secret required, owner alerts never go to a caller-chosen address, customers not relayed.
 * Run: node --test scripts/alert-relay.test.cjs
 */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
function load() {
  const file = path.join(ROOT, 'lib/chillbros/alert-relay.ts');
  assert.ok(fs.existsSync(file), 'alert relay module exists');
  const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', out)(require, mod, mod.exports);
  return mod.exports;
}
const SECRET = 'alert-secret-alert-secret-alert-secret-1';

test('needs the shared secret; a short secret never works', () => {
  const r = load();
  assert.equal(r.alertRelayAuthorized('Bearer ' + SECRET, SECRET), true);
  assert.equal(r.alertRelayAuthorized('Bearer nope', SECRET), false);
  assert.equal(r.alertRelayAuthorized(null, SECRET), false);
  assert.equal(r.alertRelayAuthorized('Bearer short', 'short'), false);
});

test('owner alerts ignore any address the caller sends and also push to the owner phone', () => {
  const p = load().planAlert({ kind: 'owner', to: 'someone@else.com', subject: 'New lead: Ana', text: 'Ana wants tint' });
  assert.equal(p.ok, true); assert.equal(p.to, null); assert.equal(p.subject, 'BookedUp: New lead: Ana'); assert.deepEqual(p.push, { title: 'BookedUp', message: 'New lead: Ana' });
});

test('shop alerts need one clean address; customers and other kinds are refused', () => {
  const r = load();
  assert.equal(r.planAlert({ kind: 'shop', to: 'Shop@Example.com', subject: 'New lead', text: 'x' }).to, 'shop@example.com');
  assert.equal(r.planAlert({ kind: 'shop', to: 'a@b.com, c@d.com', subject: 's', text: 'x' }).error, 'bad_recipient');
  assert.equal(r.planAlert({ kind: 'shop', to: 'a@b.com\nBcc: x@y.com', subject: 's', text: 'x' }).error, 'bad_recipient');
  assert.equal(r.planAlert({ kind: 'customer', to: 'a@b.com', subject: 's', text: 'x' }).error, 'kind_not_allowed');
  assert.equal(r.planAlert({ kind: 'owner', subject: '', text: 'x' }).error, 'bad_message');
  assert.equal(r.planAlert({ kind: 'owner', subject: 'a\r\nBcc: x@y.com', text: 'x' }).subject.includes('\n'), false, 'no header injection');
});

test('the route is reachable without a staff session (it checks its own secret)', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'proxy.ts'), 'utf8'), /"\/api\/alert-relay"/);
});
