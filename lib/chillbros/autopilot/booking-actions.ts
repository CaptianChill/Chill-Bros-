"use server";

import {headers} from "next/headers";
import {createHmac,randomUUID} from "node:crypto";
import {receptionTopic,receptionResponse} from "@/lib/chillbros/receptionist-guide";
import { revalidatePath } from "next/cache";

import { sendCompanyEmail } from "@/lib/chillbros/approval-notifications";
import { notifyOwner } from "@/lib/chillbros/notify";
import { sendJobCustomerEmail } from "@/lib/chillbros/customer-communications";
import { createServiceRoleClient } from "@/lib/supabase/service-client";

import { classifyUrgency } from "./playbook";
import { getAutopilotSettings, loadOpenSlots, logOutreach } from "./store";
import { parseCanonicalWindow } from "./slots";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export type BookingInput = {
  requestId?: string;
  window: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  propertyType: "residential" | "commercial";
  serviceLine: string;
  problem: string;
  ref?: { kind: "l" | "p" | "c"; value: string } | null;
  campaignCode?: string;
  website?: string; // honeypot: real people never fill this
};

const SERVICE_LINES: Record<string, string> = {
  hvac_r: "Heating & AC",
  refrigeration: "Walk-in / refrigeration",
  ice_machine: "Ice machine",
  kitchen_equipment: "Kitchen equipment",
  exhaust_hood: "Vent hood cleaning",
  maintenance: "Maintenance / tune-up",
  other: "Other",
};

const OWNER_EMAIL = () => String(process.env.COMPANY_MAIN_EMAIL || "chillprostx@gmail.com").trim();

function clean(value: unknown, max: number) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : "";
}

function digits(value: string) {
  return value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
}

export async function bookServiceAction(input: BookingInput): Promise<Result<{ jobNumber: string | null; window: string; confirmationSent: boolean }>> {
  if (input.website) return { ok: false, error: "Something went wrong. Please call us." };

  const name = clean(input.name, 200);
  const phone = clean(input.phone, 40);
  const email = clean(input.email, 320).toLowerCase();
  const address = clean(input.address, 500);
  const problem = String(input.problem ?? "").trim().slice(0, 2000);
  const propertyType = input.propertyType === "commercial" ? "commercial" : "residential";
  const serviceLine = SERVICE_LINES[input.serviceLine] ? input.serviceLine : "other";
  const window = clean(input.window, 60);

  if (name.length < 2) return { ok: false, error: "Enter your name or business name." };
  if (digits(phone).length !== 10) return { ok: false, error: "Enter a 10-digit phone number so the technician can reach you." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Check your email address." };
  if (address.length < 6) return { ok: false, error: "Enter the service address." };
  if (problem.length < 5) return { ok: false, error: "Tell us briefly what's going on." };
  if (!parseCanonicalWindow(window)) return { ok: false, error: "Pick a time." };

  const s = createServiceRoleClient();
  const settings = await getAutopilotSettings(s);

  if(receptionTopic(problem)==='danger')return {ok:false,error:receptionResponse('danger').response};
  const requestId=input.requestId||randomUUID();
  if(!/^[0-9a-f-]{36}$/i.test(requestId))return {ok:false,error:'Refresh the page and try again.'};
  const prior=await s.from('chillbros_online_booking_requests').select('request_id').eq('request_id',requestId).maybeSingle();
  if(prior.error)return {ok:false,error:'Online booking is temporarily unavailable. Please call Chill Pros.'};
  if(!prior.data){
    const incoming=await headers();const ip=incoming.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
    const key=createHmac('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY||'').update('booking:'+ip).digest('hex');
    const limit=await s.rpc('chillbros_public_service_limit',{client_key:key,request_kind:'booking'});
    if(limit.error||limit.data!==true)return {ok:false,error:'Please call Chill Pros for help with another booking.'};
    const open=await loadOpenSlots(s,settings).catch(()=>null);
    if(!open)return {ok:false,error:'We cannot verify the schedule right now. Please call Chill Pros.'};
    if(!open.some(slot=>slot.window===window))return {ok:false,error:'That time was just taken. Please pick another.'};
  }
  const urgency=classifyUrgency(problem);
  const requestedCode=String(input.campaignCode||problem.match(/\b(SAVE25|SAVE50|CARE12)\b/i)?.[0]||'').trim().toUpperCase();
  if(requestedCode==='CARE12'&&serviceLine!=='maintenance')return {ok:false,error:'Choose Maintenance / tune-up for the maintenance offer.'};
  const scope=[`Online booking (${propertyType}, ${SERVICE_LINES[serviceLine]}${urgency!=='routine'?`, ${urgency.toUpperCase()}`:''}): ${problem}`,`Contact: ${name} · ${phone}${email?` · ${email}`:''}`,`Published service fee: ${(propertyType==='commercial'?settings.commercial_service_fee:settings.residential_service_fee)||'Written quote required'}. Repairs require approval.`].join('\n');
  const saved=await s.rpc('chillbros_book_service_atomic',{request_key:requestId,payload:{name,phone,email,address,window,scope,urgency,campaign_code:requestedCode,first_time_offer:settings.first_time_offer}});
  if(saved.error||!saved.data)return {ok:false,error:saved.error?.message?.includes('just taken')?'That time was just taken. Please pick another.':'We could not confirm the booking. Please call Chill Pros.'};
  const record=saved.data as {customer_id:string;job_id:string;job_number:string|null;created_customer:boolean;replayed:boolean;campaign_code?:string;confirmation_status:string};
  const customerId=record.customer_id,createdCustomer=record.created_customer,job={id:record.job_id,job_number:record.job_number};
  if(record.replayed)return {ok:true,data:{jobNumber:job.job_number,window:formatWindow(window),confirmationSent:record.confirmation_status==='sent'}};
  const campaignNote=record.campaign_code?`Campaign ${record.campaign_code} requested. Verify eligibility before quote; no automatic discount or enrollment.`:null;
  const firstTime=createdCustomer&&Boolean(settings.first_time_offer);
  await logOutreach(s,{lane:'booking',channel:'none',recipient:digits(phone),customer_id:customerId,status:'sent',subject:`Booked ${window}`});

  // Close the loop on whatever brought them here.
  const now = new Date().toISOString();
  if (input.ref?.kind === "l") {
    await s.from("chillbros_inbound_leads").update({ status: "booked", booked_at: now, customer_id: customerId, job_id: job.id, updated_at: now }).eq("token", input.ref.value);
  } else {
    // Someone booked directly: mark any open inbound lead with the same email/phone as booked.
    if (email) await s.from("chillbros_inbound_leads").update({ status: "booked", booked_at: now, customer_id: customerId, job_id: job.id, updated_at: now }).ilike("email", email).in("status", ["new", "contacted"]);
  }
  if (input.ref?.kind === "p" && /^[0-9a-f-]{36}$/i.test(input.ref.value)) {
    await s.from("chillbros_revenue_prospects").update({ outreach_done: true, job_id: job.id, sales_status: "won", status_reason: "Booked online from autopilot outreach", last_activity_at: now, updated_at: now }).eq("id", input.ref.value);
  }

  const when = formatWindow(window);
  const ownerBody = [
    `New service call booked online.`,
    ``,
    `Customer: ${name}${createdCustomer ? " (new customer)" : ""}`,
    `When: ${when}`,
    `Where: ${address}`,
    `Type: ${propertyType} · ${SERVICE_LINES[serviceLine]}${urgency !== "routine" ? ` · ${urgency.toUpperCase()}` : ""}`,
    firstTime ? `First-time offer: ${settings.first_time_offer}` : null,
    `Problem: ${problem}`,
    campaignNote,
    `Phone: ${phone}${email ? `\nEmail: ${email}` : ""}`,
    ``,
    `It's on the schedule${job.job_number ? ` as ${job.job_number}` : ""}, unassigned. Assign a tech in Dispatch.`,
  ].filter((line) => line !== null).join("\n");
  // Emergencies (walk-in/freezer down, ice machine out, no cooling...) ring the owner's phone red right away.
  let pushAccepted=false;
  if (urgency !== "routine") {
    pushAccepted=await notifyOwner({ title: `${urgency === "emergency" ? "EMERGENCY" : "Urgent"} call booked: ${name}`.slice(0, 80), message: `Call ${phone} now. ${problem}`, level: "urgent", path: `/jobs/${job.id}` });
  } else {
    pushAccepted=await notifyOwner({ title: `New online booking: ${name}`.slice(0, 80), message: `${when}${campaignNote ? ` · ${requestedCode}` : ""} · ${problem}`, level: "important", path: `/jobs/${job.id}` });
  }
  const ownerEmail=await sendCompanyEmail(OWNER_EMAIL(), `New service call: ${name.replace(/[^\x20-\x7E]/g, "")} - ${when}`, ownerBody).catch(() => ({sent:false}));
  const confirmation=email?await sendJobCustomerEmail(job.id,"appointment").catch(()=>({status:'failed' as const})):{status:'skipped' as const};
  const confirmationSent=confirmation.status==='sent';
  await s.from('chillbros_online_booking_requests').update({confirmation_status:confirmationSent?'sent':email?'failed':'not_requested',owner_notice_status:ownerEmail.sent?(pushAccepted?'email_and_push_accepted':'email_accepted'):pushAccepted?'push_accepted':'failed'}).eq('request_id',requestId);


  for (const path of ["/dispatch", "/schedule", "/office", "/"]) revalidatePath(path);
  return { ok: true, data: { jobNumber: job.job_number ?? null, window: when, confirmationSent } };
}

function formatWindow(window: string) {
  const w = parseCanonicalWindow(window);
  if (!w) return window;
  const d = new Date(`${w.date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
  const t = (m: number) => new Date(Date.UTC(2026, 0, 1, Math.floor(m / 60), m % 60)).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
  return `${d}, ${t(w.start)} to ${t(w.end)}`;
}
