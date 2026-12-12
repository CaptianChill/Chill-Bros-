import Image from "next/image";
import {serviceCampaignActive} from "@/lib/chillbros/service-campaign";
import Link from "next/link";
import { PlatformLogo } from "@/components/platform-logo";
import { ArrowRight, CalendarCheck, ShieldCheck, MapPin, Snowflake, Flame, Utensils, Wrench } from "lucide-react";

import CustomerReceptionist from "@/components/autopilot/customer-receptionist";
import { BookingForm, type SlotOption } from "@/components/autopilot/booking-form";
import { Card, CustomerFrame } from "@/components/customer-account/customer-frame";
import { getAutopilotSettings, loadOpenSlots } from "@/lib/chillbros/autopilot/store";
import { getCustomerSession } from "@/lib/chillbros/customer-account";
import { createServiceRoleClient } from "@/lib/supabase/service-client";

export const dynamic = "force-dynamic";
export const metadata = {robots:{index:true,follow:true},alternates:{canonical:"https://chill-bros.vercel.app/book"},title: "Chill Pros | San Antonio HVAC & Commercial Equipment Repair", description: "Book Chill Pros HVAC, refrigeration, ice machine and commercial kitchen equipment service in San Antonio and Austin, Texas." };

function hourLabel(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = ((h + 11) % 12) + 1;
  return { text: m ? `${h12}:${String(m).padStart(2, "0")}` : String(h12), ampm: h < 12 ? "am" : "pm" };
}

/** "8–10am", "11am–1pm" */
function timeLabel(start: string, end: string) {
  const a = hourLabel(start);
  const b = hourLabel(end);
  return a.ampm === b.ampm ? `${a.text}–${b.text}${b.ampm}` : `${a.text}${a.ampm}–${b.text}${b.ampm}`;
}

function dayLabel(date: string, index: number) {
  if (index === 0) return "Today";
  const d = new Date(`${date}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
}

export default async function BookPage({ searchParams }: { searchParams: Promise<{ l?: string; p?: string; c?: string; service?: string; coupon?: string; property?: string }> }) {
  const query = await searchParams;
  const s = createServiceRoleClient();
  const settings = await getAutopilotSettings(s);
  const open = await loadOpenSlots(s, settings).catch(() => []);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);
  const slots: SlotOption[] = open.map((slot) => ({
    date: slot.date,
    dayLabel: slot.date === today ? "Today" : slot.date === tomorrowIso ? "Tomorrow" : dayLabel(slot.date, 1),
    window: slot.window,
    timeLabel: timeLabel(slot.start, slot.end),
  }));

  // An inbound lead's private link pre-fills what they already told us.
  let prefill: { name?: string; email?: string; phone?: string; address?: string; problem?: string; propertyType?: "residential" | "commercial" } = {};
  let ref: { kind: "l" | "p" | "c"; value: string } | null = null;
  if (query.l && /^[0-9a-f]{32}$/i.test(query.l)) {
    const { data } = await s.from("chillbros_inbound_leads").select("name,email,phone,address,message,property_type,status").eq("token", query.l).maybeSingle();
    if (data) {
      ref = { kind: "l", value: query.l };
      prefill = { name: data.name ?? "", email: data.email ?? "", phone: data.phone ?? "", address: data.address ?? "", problem: data.message ?? "", propertyType: data.property_type === "commercial" ? "commercial" : data.property_type === "residential" ? "residential" : undefined };
    }
  } else if (query.p && /^[0-9a-f-]{36}$/i.test(query.p)) {
    ref = { kind: "p", value: query.p };
    prefill = { propertyType: "commercial" };
  } else if (query.c && /^[0-9a-f-]{36}$/i.test(query.c)) {
    ref = { kind: "c", value: query.c };
  }

  // A signed-in customer (from their Chill Pros homepage) books with their details
  // already filled in, so the booking matches their existing record by email/phone.
  let accountName: string | null = null;
  const session = !ref ? await getCustomerSession().catch(() => null) : null;
  if (session?.customerIds.length) {
    const { data: rows } = await s.from("chillbros_customers").select("name,email,phone,address").in("id", session.customerIds).order("name").limit(1);
    const c = rows?.[0];
    if (c) {
      accountName = c.name ?? null;
      prefill = { name: c.name ?? "", email: c.email ?? session.email ?? "", phone: c.phone ?? "", address: c.address ?? "", propertyType: "commercial" };
    }
  }

  const fees = [settings.residential_service_fee ? "Home: " + settings.residential_service_fee : null, settings.commercial_service_fee ? "Business: " + settings.commercial_service_fee : null].filter(Boolean);
  const baseNote = (fees.length ? fees.join(" · ") + ". " : "") + "Written quote before repairs. Nothing is done without your approval.";
  const showOffer = Boolean(settings.first_time_offer) && !accountName && ref?.kind !== "c";
  const feeNote = showOffer ? "New customer? " + settings.first_time_offer + ". " + baseNote : baseNote;
  const campaignActive = serviceCampaignActive();
  const services = [
    { id: "hvac_r", title: "Heating & AC", detail: "Comfort for your home or business.", Icon: Flame, property: "" },
    { id: "refrigeration", title: "Refrigeration", detail: "Walk-ins, freezers and prep tables.", Icon: Snowflake, property: "commercial" },
    { id: "ice_machine", title: "Ice machines", detail: "Diagnostics, repairs and routine care.", Icon: Snowflake, property: "commercial" },
    { id: "kitchen_equipment", title: "Cooking equipment", detail: "Ovens, fryers, grills and more.", Icon: Utensils, property: "commercial" },
    { id: "exhaust_hood", title:"Vent hood cleaning",detail:"Confirm kitchen exhaust cleaning scope.",Icon:Utensils,property:"commercial" },
    { id: "maintenance", title: "Preventive maintenance", detail: "Care tailored to your equipment.", Icon: Wrench, property: "" },
    ...(settings.hood_cleaning_active ? [{ id: "exhaust_hood", title: "Vent hood cleaning", detail: "Commercial kitchen exhaust cleaning.", Icon: Wrench, property: "commercial" }] : []),
  ].filter(service=>service.id!=="exhaust_hood"||settings.hood_cleaning_active);
  const initialCoupon = campaignActive && ["SAVE25", "SAVE50", "CARE12"].includes(query.coupon ?? "") ? query.coupon! : "";
  const initialService = initialCoupon === "CARE12" ? "maintenance" : services.some(item => item.id === query.service) ? query.service! : "hvac_r";
  if (query.property === "commercial" || query.property === "residential") prefill.propertyType = query.property;
  const bookingHref = (service?: string, property?: string, coupon?: string) => {
    const params = new URLSearchParams();
    if (ref) params.set(ref.kind, ref.value);
    if (service) params.set("service", service);
    if (property) params.set("property", property);
    if (coupon) params.set("coupon", coupon);
    const search = params.toString();
    return "/book" + (search ? "?" + search : "") + "#schedule-service";
  };
  return (
    <CustomerFrame accountName={accountName} right={<Link href="/my" className="mt-1 inline-block rounded-lg border border-white/30 px-3 py-2 text-xs font-bold text-white">Customer account</Link>}>
      <div className="space-y-8 pb-16 sm:space-y-12 sm:pb-2">
        <section className="relative isolate overflow-hidden rounded-[28px] bg-[#071728] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-16">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_20%,#235a93_0%,transparent_60%)]" aria-hidden="true" />
          <svg aria-hidden="true" viewBox="0 0 300 250" className="pointer-events-none absolute -bottom-5 -right-10 -z-10 w-72 opacity-25 sm:w-[420px]" fill="none">
            <path d="M110 8h67v57l26 8 19-7 22 17 42 3 8 32-24 33-32 16-22 27-12 38-23-9-26-48-26-29-26 10-30-28-35-32 72-1Z" stroke="#9CCBFF" strokeWidth="3"/>
            <circle cx="179" cy="170" r="7" fill="#9CCBFF"/><circle cx="179" cy="170" r="15" stroke="#9CCBFF"/>
          </svg>
          <div className="mb-5 flex items-center gap-4 sm:float-right sm:ml-6 sm:mb-2"><PlatformLogo className="h-28 w-32 object-contain sm:h-44 sm:w-48" decorative /></div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-[#9CCBFF]"><MapPin size={16}/> San Antonio · Austin · Texas</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">Keeping the Alamo City running.</h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">Texas-based HVAC, refrigeration, ice machine and commercial kitchen equipment service. From your home to your restaurant, keep your equipment running.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#schedule-service" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#1F6FEB] px-5 py-3 font-bold text-white">Book service <ArrowRight size={18}/></a>
            <a href="tel:+12108161372" className="inline-flex min-h-12 items-center rounded-xl border border-white/40 px-5 py-3 font-semibold text-white">Call 210-816-1372</a>
            <a href="sms:+12108161372" className="inline-flex min-h-12 items-center rounded-xl border border-white/40 px-5 py-3 font-semibold text-white">Text us</a>
          </div>
          <p className="mt-6 text-sm font-semibold text-[#9CCBFF]">Repair · Maintenance · Installation</p>
        </section>
        <figure className="overflow-hidden rounded-2xl border border-[#B9CBE3] bg-white"><Image src="https://upload.wikimedia.org/wikipedia/commons/4/4d/San_Antonio_Skyline_2026.jpg" alt="San Antonio, Texas skyline" width={1400} height={645} sizes="(max-width: 640px) 100vw, 1024px" className="h-44 w-full object-cover sm:h-64"/><figcaption className="px-4 py-2 text-xs text-[#3D5170]">San Antonio skyline · <a href="https://commons.wikimedia.org/wiki/File:San_Antonio_Skyline_2026.jpg" className="underline">Medialecent</a> · <a href="https://creativecommons.org/licenses/by/4.0/" className="underline">CC BY 4.0</a> · cropped to fit.</figcaption></figure>
        <div className="grid gap-3 sm:grid-cols-3">
          {[{Icon:MapPin,title:"Local service",detail:"San Antonio, Austin and surrounding areas"},{Icon:ShieldCheck,title:"Clear written quotes",detail:"Approve repairs before work begins"},{Icon:CalendarCheck,title:"Online scheduling",detail:"Choose from actual available times"}].map(({Icon,title,detail})=><div key={title} className="flex items-start gap-3 rounded-2xl border border-[#B9CBE3] bg-white p-4"><Icon className="mt-1 shrink-0 text-[#1F6FEB]" size={22}/><div><h2 className="font-bold text-[#0B1220]">{title}</h2><p className="text-sm text-[#3D5170]">{detail}</p></div></div>)}
        </div>
        <nav aria-label="Customer services" className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[#B9CBE3] pb-4 text-sm font-bold text-[#1452C2]"><a href="#services">Services</a><a href="#service-assistant">Service assistant</a>{campaignActive ? <a href="#offers">Coupons</a> : null}<a href="#maintenance">Maintenance</a><a href="#schedule-service">Book online</a><Link href="/my">Customer account</Link></nav>
        <section id="services" className="scroll-mt-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#1452C2]">One local service team</p>
          <h2 className="mt-2 text-3xl font-bold text-[#0B1220]">What can we help you with?</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map(({id,title,detail,Icon,property})=><Link key={id} href={bookingHref(id,property,initialCoupon)} className="group rounded-2xl border border-[#B9CBE3] bg-white p-5 shadow-sm transition hover:border-[#1F6FEB] hover:shadow-md"><div className="mb-4 inline-flex rounded-xl bg-[#EAF3FF] p-3 text-[#1F6FEB]"><Icon size={25}/></div><h3 className="text-lg font-bold text-[#0B1220]">{title}</h3><p className="mt-1 text-sm text-[#3D5170]">{detail}</p><span className="mt-4 inline-flex items-center gap-2 font-semibold text-[#1452C2]">Schedule <ArrowRight size={16}/></span></Link>)}
          </div>
        </section>
        <CustomerReceptionist attribution={ref ? new URLSearchParams({[ref.kind]:ref.value}).toString() : ""} coupon={initialCoupon}/>
        {campaignActive ? <section id="offers" className="rounded-3xl border border-[#B9CBE3] bg-[#EAF3FF] p-5 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#1452C2]">Returning customer savings · Through Dec. 31</p>
          <h2 className="mt-2 text-3xl font-bold text-[#0B1220]">Keep more money in your pocket.</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[{code:"SAVE25",value:"$25 off",detail:"Approved repair labor of $250+",service:""},{code:"SAVE50",value:"$50 off",detail:"Approved repair labor of $500+",service:""},{code:"CARE12",value:"12% off",detail:"First eligible multi-unit annual maintenance agreement",service:"maintenance"}].map(o=><Link key={o.code} href={bookingHref(o.service,"",o.code)} className="rounded-xl border border-[#B9CBE3] bg-white p-4 hover:border-[#1F6FEB]"><p className="text-3xl font-extrabold text-[#1452C2]">{o.value}</p><p className="mt-2 text-sm font-semibold text-[#0B1220]">{o.detail}</p><p className="mt-4 text-sm font-bold text-[#1452C2]">Claim {o.code} →</p></Link>)}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#3D5170]">Returning customers only. Routine appointments, book by Dec. 31, 2026. One offer per location; no stacking. Repair thresholds exclude diagnostic/trip fees, parts and tax. Eligibility confirmed before work. Maintenance enrollment requires an approved quote and agreement.</p>
        </section> : null}
        <section id="maintenance" className="rounded-3xl bg-[#071728] p-6 text-white sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#9CCBFF]">Chill Pros maintenance</p><h2 className="mt-2 text-3xl font-bold">Stay ahead of the next breakdown.</h2>
          <p className="mt-3 max-w-xl text-white/85">Request a preventive maintenance plan for your HVAC, refrigeration or kitchen equipment. We review your equipment and recommend service frequency and pricing before you sign up.</p>
          <Link href={bookingHref("maintenance","","")} className="mt-5 inline-flex rounded-xl bg-[#1F6FEB] px-5 py-3 font-bold text-white">Request a maintenance plan</Link>
        </section>
        <section id="schedule-service" className="scroll-mt-6">
          <div className="mb-4"><p className="text-xs font-bold uppercase tracking-widest text-[#1452C2]">Book online</p><h2 className="mt-2 text-3xl font-bold text-[#0B1220]">Let&apos;s get you scheduled.</h2><p className="mt-2 text-[#3D5170]">Choose an available appointment, tell us what you need and receive confirmation. No account needed.</p></div>
          <Card><BookingForm key={initialService + ":" + initialCoupon + ":" + (prefill.propertyType ?? "")} slots={slots} prefill={prefill} refParam={ref} feeNote={feeNote} hoodActive={settings.hood_cleaning_active} initialService={initialService} initialCoupon={initialCoupon} campaignActive={campaignActive}/></Card>
        </section>
        <section className="rounded-2xl border border-[#B9CBE3] bg-white p-5"><h2 className="text-xl font-bold text-[#0B1220]">Serving the heart of Texas</h2><p className="mt-2 text-[#3D5170]">Chill Pros serves San Antonio, Austin and surrounding communities. Appointment availability depends on location and technician scheduling. For urgent equipment issues or help finding an appointment, call <a className="font-bold text-[#1452C2]" href="tel:+12108161372">210-816-1372</a>.</p></section>
        <section className="rounded-2xl border border-[#B9CBE3] bg-white p-5"><h2 className="text-xl font-bold text-[#0B1220]">Already a Chill Pros customer?</h2><p className="mt-2 text-[#3D5170]">Access your equipment, service history, invoices and maintenance agreements in one place.</p><Link href="/my" className="mt-4 inline-flex font-bold text-[#1452C2]">Open your customer account →</Link></section>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#B9CBE3] bg-white p-3 shadow-lg sm:hidden"><a href="#schedule-service" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1F6FEB] font-bold text-white">Book service <ArrowRight size={18}/></a></div>
    </CustomerFrame>
  );
}
