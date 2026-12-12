'use server';
import {revalidatePath} from 'next/cache';
import {getCurrentStaffProfile} from '@/lib/supabase/auth-server';
import {createServiceRoleClient} from '@/lib/supabase/service-client';
import {campaignDiscount} from './service-campaign';
export async function reviewServiceCoupon(form:FormData):Promise<void>{
 const profile=await getCurrentStaffProfile();if(!profile||!['manager','office'].includes(profile.role))throw Error('Office access required.');
 const id=String(form.get('requestId')||''),s=createServiceRoleClient();
 const {data:r,error}=await s.from('chillbros_online_booking_requests').select('*').eq('request_id',id).maybeSingle();
 if(error||!r?.campaign_code||r.campaign_status==='applied')throw Error('This request is unavailable or already applied.');
 const labor=Math.round(Number(form.get('labor')||0)*100),annual=Math.round(Number(form.get('annual')||0)*100),units=Number(form.get('units')||0),reference=String(form.get('reference')||'').trim();
 if(![labor,annual,units].every(Number.isSafeInteger)||Math.min(labor,annual,units)<0||!reference||reference.length>200||form.get('verified')!=='on')throw Error('Verify eligible labor or units, scope and the written quote reference.');
 const discount=campaignDiscount(r.campaign_code,{returningCustomer:!r.created_customer,routine:true,laborCents:labor,annualPlanCents:annual,units,alreadyUsed:false},new Date(r.created_at));
 if(!discount)throw Error('The stated quote does not meet this offer’s requirements.');
 const applied=form.get('action')==='applied';
 if(applied){
  if(r.campaign_code==='CARE12'){
   const {data:a}=await s.from('chillbros_service_agreements').select('customer_id,discount_type,discount_value,start_date,end_date,status,monthly_subtotal').eq('id',reference).maybeSingle();
   const end=a?.start_date?new Date(a.start_date+'T12:00:00Z'):null;if(end)end.setUTCFullYear(end.getUTCFullYear()+1);
   if(!a||a.customer_id!==r.customer_id||Math.round(Number(a.monthly_subtotal)*1200)!==annual||a.discount_type!=='percent'||Number(a.discount_value)!==12||!end||a.end_date!==end.toISOString().slice(0,10)||!['proposed','accepted','active'].includes(a.status))throw Error('Use the matching customer’s quoted 12-month agreement with the 12% discount and explicit end date.');
  }else{
   const {data:i}=await s.from('chillbros_invoices').select('customer_id,job_id,discount_type,discount_value,status').eq('id',reference).maybeSingle();
   if(!i||i.customer_id!==r.customer_id||i.job_id!==r.job_id||i.discount_type!=='dollar'||Math.round(Number(i.discount_value)*100)!==discount||i.status==='void')throw Error('The matching job estimate/invoice must already contain exactly this coupon’s dollar discount. Use the existing pricing editor; no stacking.');
  }
 }
 const review={laborCents:labor,annualPlanCents:annual,units,discountCents:discount,reference,reviewedBy:profile.id,reviewedAt:new Date().toISOString()};
 const saved=await s.from('chillbros_online_booking_requests').update({campaign_status:applied?'applied':'reviewed',review}).eq('request_id',id).neq('campaign_status','applied');
 if(saved.error)throw Error(saved.error.code==='23505'?'An offer has already been reserved for this service location.':'Could not save the offer review.');
 revalidatePath('/owner/service-campaign');
}
