import assert from 'node:assert/strict';

const origin = `http://127.0.0.1:${process.env.VR_FIXTURE_PORT || 8764}`;
const admin = { 'x-admin-pin': 'synthetic-admin-test-pin' };
const performance = { 'x-portal-token': 'synthetic-vehicle-radar-vp-owner' };
const other = { 'x-portal-token': 'synthetic-vehicle-radar-other-owner' };

async function invoke(path, headers, payload) {
  const response = await fetch(origin + '/api/' + path, {
    headers: { ...headers, ...(payload ? { 'content-type': 'application/json' } : {}) },
    ...(payload ? { method: 'POST', body: JSON.stringify(payload) } : {}),
  });
  const data = await response.json();
  return { data, status: response.status };
}

if (process.argv.includes('--verify-persistence')) {
  const { data, status } = await invoke('portal', performance);
  assert.equal(status, 200);
  assert.equal(data.cards.length, 1);
  assert.equal(data.cards[0].buyer_status, 'contacted');
  assert.equal(data.leads.length, 1);
  assert.equal(data.leads[0].name, 'Fixture Website Inquiry');
  assert.equal(data.leads[0].buyer_status, 'new');
  console.log('PASS: new server process reads persisted synthetic leads, assignments and owner follow-up state.');
  process.exit(0);
}

assert.equal((await invoke('owner')).status, 401);
assert.equal((await invoke('portal')).status, 401);
const authOwner = await invoke('owner', admin);
assert.equal(authOwner.status, 200, JSON.stringify(authOwner));
assert.equal(authOwner.data.websiteRoutingReady, true);
const [buyerA, buyerB] = authOwner.data.buyers.sort((a, b) => a.id - b.id);
const input = {
  name: 'Fixture Website Inquiry', site: 'vperformance', kind: 'local', phone: '2105550102',
  consent: true, vehicle: '2025 synthetic vehicle', service: 'Tint', source: 'sandbox-campaign',
};
const initial = await invoke('lead', {}, input);
assert.equal(initial.status, 200, JSON.stringify(initial));
const [publicOwner, secondOwner] = await Promise.all([invoke('portal', performance), invoke('portal', other)]);
assert.equal(publicOwner.status, 200, JSON.stringify(publicOwner));
assert.equal(secondOwner.status, 200, JSON.stringify(secondOwner));
assert.equal(publicOwner.data.leads.length, 1);
assert.equal(publicOwner.data.leads[0].source, 'V Performance page / sandbox-campaign');
assert.equal(secondOwner.data.leads.length, 0);
const inquiryId = publicOwner.data.leads[0].id;
assert.equal((await invoke('portal', other, { kind: 'lead', id: inquiryId, status: 'lost' })).status, 404);
assert.equal((await invoke('portal', performance, { kind: 'lead', id: inquiryId, status: 'contacted', notes: 'Internal shop A' })).status, 200);
assert.equal((await invoke('portal', performance)).data.leads[0].buyer_notes, 'Internal shop A');
assert.equal((await invoke('owner', admin, { action: 'assign_lead', id: inquiryId, buyer_id: buyerB.id })).status, 200);
assert.equal((await invoke('portal', performance)).data.leads.length, 0);
const bLead = (await invoke('portal', other)).data.leads[0];
assert.equal(bLead.buyer_status, 'new');
assert.equal(bLead.buyer_notes, null);
assert.equal((await invoke('owner', admin, { action: 'assign_lead', id: inquiryId, buyer_id: buyerA.id })).status, 200);
const { data: createdCard, status: createStatus } = await invoke('owner', admin, {
  action: 'create_card', name: 'Fixture Direct Prospect', contact: 'Site: https://example.invalid', score: 'A',
});
assert.equal(createStatus, 200, JSON.stringify(createdCard));
const deliver = { action: 'assign_card', prospect_id: createdCard.card.id, buyer_id: buyerA.id };
assert.equal((await invoke('owner', admin, deliver)).status, 200);
assert.equal((await invoke('owner', admin, deliver)).status, 200);
const { cards } = (await invoke('portal', performance)).data;
assert.equal(cards.length, 1);
assert.equal(cards[0].name, 'Fixture Direct Prospect');
assert.equal((await invoke('portal', other)).data.cards.length, 0);
assert.equal((await invoke('portal', other, { kind: 'card', id: cards[0].assignment_id, status: 'lost' })).status, 404);
assert.equal((await invoke('portal', performance, { kind: 'card', id: cards[0].assignment_id, status: 'contacted' })).status, 200);

const newBuyerBody = { action: 'create_buyer', business_name: 'Synthetic VIP', email: 'vip@example.invalid', services: ['PPF', 'Tint', 'Tint'] };
const newBuyer = await invoke('owner', admin, newBuyerBody);
assert.equal(newBuyer.status, 200, JSON.stringify(newBuyer));
assert.deepEqual(newBuyer.data.buyer.services, ['PPF', 'Tint']);
assert.equal((await invoke('owner', admin, newBuyerBody)).status, 409);
const initialBuyerToken = { 'x-portal-token': newBuyer.data.buyer.token };
assert.equal((await invoke('portal', initialBuyerToken)).status, 200);
const rotation = await invoke('owner', admin, { action: 'new_buyer_link', id: newBuyer.data.buyer.id });
assert.equal(rotation.status, 200);
assert.equal((await invoke('portal', initialBuyerToken)).status, 401);
const newBuyerToken = { 'x-portal-token': rotation.data.token };
assert.equal((await invoke('portal', newBuyerToken)).status, 200);
assert.equal((await invoke('owner', admin, { action: 'set_buyer_active', id: newBuyer.data.buyer.id, active: false })).status, 200);
assert.equal((await invoke('portal', newBuyerToken)).status, 401);
console.log('PASS: exact public, owner and admin handlers against synthetic PostgreSQL schema. Branded intake, source attribution, tenant isolation, status persistence, reassignment privacy, direct-card assignment and dedup, VIP setup, token rotation and deactivation.');
