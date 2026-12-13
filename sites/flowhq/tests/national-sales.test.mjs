import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {CURRENT_PLANS} from '../lib/retail.js';
import {OFFERS,checkReport} from '../lib/playbooks.js';
const expected={gcheck:[0,0],forms:[49,0],facebook:[99,0],audit:[25,0],gfound:[125,0],package:[299,0],refresh:[75,0],fivepage:[600,0],page:[125,0],fresh:[0,249],care:[0,89],standard_1:[15,0],standard_5:[65,0],standard_10:[120,0],exclusive_1:[35,0],exclusive_5:[150,0],exclusive_10:[280,0],appointment_1:[65,0],appointment_5:[295,0],appointment_10:[550,0],starter_subscription:[0,119],growth_subscription:[0,219],pro_subscription:[0,399],appointment_subscription:[0,549]};
assert.equal(CURRENT_PLANS.length,Object.keys(expected).length);
for(const p of CURRENT_PLANS)assert.deepEqual([p.setup,p.monthly],expected[p.id],p.id);
for(const [key,p] of Object.entries(OFFERS))assert.equal(p.price,expected[key][p.monthly?1:0],key);
assert.equal(checkReport({}, {found:'no'},5).price,'$99 (founding price, 5 spots left; regular $125)');
const root=new URL('../public/site/',import.meta.url);
const text=file=>readFileSync(new URL(file,root),'utf8');
for(const file of readdirSync(root).filter(f=>f.endsWith('.html'))){const html=text(file);assert.ok(!html.includes('https://square.link/'),file+' retired checkout');assert.ok(!/Brae Morrison|B\.M\., Founder/.test(html),file+' personal owner name');assert.ok(!/Payment received/.test(html),file+' unverified payment claim');}
assert.equal((text('index.html').match(/class="card need-card"/g)||[]).length,6);
assert.ok(text('refresh.html').includes('Paid in full up front'));
assert.ok(text('websites.html').includes('$149.50'));
for(const file of ['demo/auto.html','demo/hvac.html'])assert.ok(text(file).includes('Demo only — nothing sent'));
console.log('PASS: 24 approved retail offers, matching delivery prices, first-10 founding price, privacy, deposits, six choices and truthful demos.');
