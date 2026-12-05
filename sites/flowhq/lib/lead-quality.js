// Completion is an evidence checklist, separate from a ranking score or sale status.
export const QUALITY_VERSION = '2026-12-03.1';
export const QUALITY_FIELDS = [
  ['decision_role','Decision-maker role and buying authority'],
  ['confirmed_need','Specific need confirmed by the contact'],
  ['business_impact','Customer benefit: lost work, cost, time or operational problem confirmed by them'],
  ['success_measure','How the customer will measure success and current baseline (unknown must be resolved)'],
  ['scope','Scope, quantities and service requested'],
  ['timing','Required timing and urgency'],
  ['budget','Budget or agreed quote / diagnostic process'],
  ['constraints','Access, hours and constraints (write none if confirmed)'],
  ['contact_basis','Contact permission or documented lawful contact basis'],
  ['sharing_basis','Permission or documented basis to share with the intended recipient'],
  ['evidence','Evidence link or traceable conversation / record reference'],
  ['verified_at','Last direct verification date','date'],
  ['next_action','Agreed next action and responsible person'],
  ['next_action_at','Next action due date','date'],
  ['job_details','For job requests: equipment / asset details and symptoms'],
  ['offer_fit','For business prospects: matching offer and reason it fits']
].map(([id,label,type='text'])=>({id,label,type}));
export function cleanQualification(input) {
  if(!input || typeof input!=='object' || Array.isArray(input)) throw Error('Enter the lead checklist.');
  return Object.fromEntries(QUALITY_FIELDS.map(f=>[f.id,typeof input[f.id]==='string'?input[f.id].trim().slice(0,1500):'']));
}
export function assessLead(lead, now = new Date()) {
  let data={};try{data=typeof lead.qualification==='string'?JSON.parse(lead.qualification):lead.qualification||{};}catch{}
  if(!data||typeof data!=='object'||Array.isArray(data))data={};
  const missing=[];
  const known=value=>typeof value==='string'&&value.trim()&&!/^(unknown|tbd|n\/?a|not (?:known|confirmed|verified)|pending|none yet)[.!]?$/i.test(value.trim());
  const need=(ok,label)=>{if(!ok)missing.push(label);};
  need(typeof lead.name==='string'&&lead.name.trim(),'Business or customer name');
  need(typeof lead.contact_name==='string'&&lead.contact_name.trim(),'Named decision-maker');
  need(/^(?:1)?[2-9]\d{9}$/.test(String(lead.phone||'').replace(/\D/g,'')) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email||''),'Valid direct phone or email');
  need(typeof lead.address==='string'&&lead.address.trim(),'Service location or business address');
  need(Boolean(lead.category||lead.trade),'Trade / service category');
  for(const f of QUALITY_FIELDS.filter(f=>f.type!=='date'&&f.id!=='job_details'&&f.id!=='offer_fit'))need(known(data[f.id]),f.label);
  const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s?Date.parse(s+'T00:00:00Z'):NaN;
  const today=Date.parse(now.toISOString().slice(0,10)+'T00:00:00Z');
  const verified=date(data.verified_at),due=date(data.next_action_at),windowDays=lead.kind==='job'?7:30;
  need(Number.isFinite(verified)&&verified<=today&&today-verified<=windowDays*86400000,`Direct verification within ${windowDays} days`);
  need(Number.isFinite(due)&&due>=today,'Next action due today or later');
  need(known(data[lead.kind==='job'?'job_details':'offer_fit']),lead.kind==='job'?'Equipment / asset and problem details':'Matching offer and fit');
  need(!lead.dnc,'Not marked do-not-contact');
  need(data.recheck_required!==true,'Recheck the checklist after the source update');
  need(!['dead','lost','won','closed','sent','archived'].includes(lead.stage),'Lead is still open');
  return {version:QUALITY_VERSION,complete:missing.length===0,missing,data,verificationWindowDays:windowDays};
}
