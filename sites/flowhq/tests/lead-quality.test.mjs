import test from 'node:test';
import assert from 'node:assert/strict';
import { assessLead, QUALITY_FIELDS, cleanQualification } from '../lib/lead-quality.js';
import { salesPlan } from '../lib/flowbrain.js';
const now=new Date('2026-12-03T18:00:00Z');
const qualification=Object.fromEntries(QUALITY_FIELDS.map(f=>[f.id,f.type==='date'?'2026-12-03':'Confirmed test evidence']));
const lead={name:'Test business',contact_name:'Test decision maker',phone:'2105550123',email:'',address:'Test service location',category:'HVAC',kind:'job',stage:'available',dnc:0,qualification};
test('fully documented open job is complete',()=>assert.equal(assessLead(lead,now).complete,true));
test('every shared requirement independently blocks incomplete leads',()=>{
 for(const f of QUALITY_FIELDS.filter(f=>f.id!=='offer_fit')){
  const result=assessLead({...lead,qualification:{...qualification,[f.id]:''}},now);
  assert.equal(result.complete,false,f.id);assert.ok(result.missing.length,f.id);
 }
});
test('job and prospect requirements differ',()=>{
 assert.equal(assessLead({...lead,kind:'prospect',qualification:{...qualification,job_details:''}},now).complete,true);
 assert.equal(assessLead({...lead,kind:'prospect',qualification:{...qualification,offer_fit:''}},now).complete,false);
});
test('missing direct contact, authority, address or trade blocks completion',()=>{
 for(const patch of [{contact_name:''},{phone:'',email:''},{address:''},{category:'',trade:''}])assert.equal(assessLead({...lead,...patch},now).complete,false);
});
test('contact number must have exactly 10 US digits or country code 1',()=>{
 for(const phone of ['21055501234','123',''])assert.equal(assessLead({...lead,phone},now).complete,false);
 assert.equal(assessLead({...lead,phone:'+1 (210) 555-0123'},now).complete,true);
});
test('stale, future, impossible and missing dates fail closed',()=>{
 for(const verified_at of ['2026-11-25','2026-12-04','2026-99-99','2026-02-30',''])assert.equal(assessLead({...lead,qualification:{...qualification,verified_at}},now).complete,false);
});
test('prospects expire after 30 days, jobs after 7',()=>{
 const row={...lead,qualification:{...qualification,verified_at:'2026-11-10'}};
 assert.equal(assessLead(row,now).complete,false);assert.equal(assessLead({...row,kind:'prospect'},now).complete,true);
});
test('overdue next action, DNC and terminal states cannot be complete',()=>{
 assert.equal(assessLead({...lead,qualification:{...qualification,next_action_at:'2026-12-02'}},now).complete,false);
 assert.equal(assessLead({...lead,dnc:1},now).complete,false);
 for(const stage of ['closed','lost','dead','sent','won'])assert.equal(assessLead({...lead,stage},now).complete,false);
});
test('unknown placeholders and malformed stored JSON cannot satisfy checklist',()=>{
 for(const business_impact of ['unknown','TBD','N/A','not confirmed'])assert.equal(assessLead({...lead,qualification:{...qualification,business_impact}},now).complete,false);
 assert.equal(assessLead({...lead,qualification:'broken JSON'},now).complete,false);
});
test('qualification input only keeps known bounded strings',()=>{
 const out=cleanQualification({scope:'x'.repeat(2000),verified_at:4,secret:'drop'});assert.equal(out.scope.length,1500);assert.equal(out.verified_at,'');assert.equal(out.secret,undefined);
});
test('sales plan prioritizes customer benefit and includes approved working example',()=>{
 const policy={approved:true,revision:'test',terms_reference:'test terms',claims:['Test approved capability'],offers:[{id:'test',name:'Test offer',scope:'Test scope',price_text:'Approved price'}]};
 const p=salesPlan({business_name:'Test',industry:'HVAC',pain_point:'Missed appointment bookings',offer_id:'test'},policy);
 assert.match(p.discovery[0],/why.*need/);assert.match(p.pitch,/DISCOVERY FIRST/);assert.match(p.close,/If value is not established/);assert.equal(p.example.url,'https://sa-ppf-wrap-quotes.vercel.app/vperformance');
});
