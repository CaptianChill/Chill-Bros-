import assert from 'node:assert/strict';
import { permitRows } from '../lib/lead-bots.js';
const rows = permitRows([
  { taxpayer_number: '1', outlet_number: '1', outlet_name: 'ALAMO CITY TOWING LLC', outlet_address: '123 MAIN ST', outlet_city: 'SAN ANTONIO', outlet_zip_code: '78201', outlet_naics_code: '488410', outlet_permit_issue_date: '2026-11-02T00:00:00.000', outlet_first_sales_date: '2026-10-15T00:00:00.000' },
  { taxpayer_number: '2', outlet_number: '1', outlet_name: 'SILKY SMOOTH WAXING', outlet_naics_code: '812112', outlet_permit_issue_date: '2026-11-02T00:00:00.000' },
  { taxpayer_number: '3', outlet_number: '1', outlet_name: 'JIFFY LUBE #22', outlet_naics_code: '811191', outlet_permit_issue_date: '2026-11-02T00:00:00.000' }]);
assert.equal(rows.length, 1);
assert.equal(rows[0].trade, 'Towing'); assert.equal(rows[0].signal_at, '2026-10-15'); assert.match(rows[0].summary, /Newly opened towing/); assert.equal(rows[0].source_ref, 'txcpa-1-1');
console.log('permits tests: 4 passed');
