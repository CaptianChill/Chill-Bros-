import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ScheduleDeleteButton } from "@/components/schedule-delete-button";
import { ScheduleSubmitButton } from "@/components/schedule-submit-button";
import { getActiveTechnicians } from "@/lib/chillbros/operations-queries";
import { getCalendarJobs, getNeedsSchedulingJobs } from "@/lib/chillbros/schedule-queries";
import { getCustomers } from "@/lib/chillbros/queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { createTeamMeetingAction, rescheduleJobAction } from "./actions";
import { createScheduleCustomerAction } from "./customer-actions";

export const dynamic = "force-dynamic";
// `week` is the focus date (actions redirect back with it); `day` picks a day on the board.
type Props = { searchParams: Promise<{ week?: string; day?: string; success?: string; error?: string; warning?: string; customer?: string }> };
const field = "ds-field";
const label = "ds-field-label text-left";
const TIMES = Array.from({ length: 48 }, (_, i) => { const total = i * 30; return `${String(Math.floor(total / 60)).padStart(2,"0")}:${String(total % 60).padStart(2,"0")}`; });
const MAX_CHIPS = 3;
function ctToday() { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()); const map = Object.fromEntries(parts.map((p) => [p.type,p.value])); return `${map.year}-${map.month}-${map.day}`; }
function validDate(value?: string) { return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value)); }
function dateAt(value: string) { return new Date(`${value}T12:00:00Z`); }
function ymd(date: Date) { return date.toISOString().slice(0,10); }
function mondayOf(value: string) { const d = dateAt(value); const day = d.getUTCDay(); d.setUTCDate(d.getUTCDate() - (day === 0 ? 6 : day - 1)); return ymd(d); }
function shift(value: string, days: number) { const d = dateAt(value); d.setUTCDate(d.getUTCDate()+days); return ymd(d); }
function firstOfMonth(value: string) { const d = dateAt(value); d.setUTCDate(1); return ymd(d); }
function addMonths(value: string, months: number) { const d = dateAt(firstOfMonth(value)); d.setUTCMonth(d.getUTCMonth()+months); return ymd(d); }
function lastOfMonth(value: string) { return shift(addMonths(value,1), -1); }
function labelMonth(value: string) { return dateAt(firstOfMonth(value)).toLocaleDateString("en-US", { timeZone:"UTC", month:"long", year:"numeric" }); }
function labelDay(value: string) { return dateAt(value).toLocaleDateString("en-US", { timeZone:"UTC", weekday:"long", month:"short", day:"numeric" }); }
function dayNumber(value: string) { return dateAt(value).getUTCDate(); }
const WEEKDAY_LABELS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function displayTime(value: string) { const [h,m] = value.split(":").map(Number); return new Date(Date.UTC(2026,0,1,h,m)).toLocaleTimeString("en-US", { timeZone:"UTC", hour:"numeric", minute:"2-digit" }); }
/** "07:00" -> "7a", "13:30" -> "1:30p": fits inside a calendar cell. */
function shortTime(value: string) { const [h,m] = value.split(":").map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2,"0")}` : ""}${h < 12 ? "a" : "p"}`; }
function parseWindow(value: string | null) { const match = String(value ?? "").match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})-(\d{2}:\d{2}) CT$/); return match ? { date:match[1], start:match[2], end:match[3] } : null; }
function isMeeting(scope: string | null) { return String(scope ?? "").startsWith("[TEAM MEETING]"); }
function meetingTitle(scope: string | null) { return String(scope ?? "").replace(/^\[TEAM MEETING\]\s*/,"").split(" | Attendees:")[0]; }
/** First line of the address only ("15900 La Cantera Pkwy"), so cards stay one line. */
function shortLocation(value: string | null) { return String(value ?? "").split(",")[0].trim(); }
function firstName(value: string | null) { return String(value ?? "").trim().split(/\s+/)[0] ?? ""; }
function uniqueCustomers<T extends { name: string }>(rows: T[]) { const seen = new Set<string>(); return rows.filter((row) => { const key = row.name.trim().toLowerCase().replace(/\s+/g," "); if (seen.has(key)) return false; seen.add(key); return true; }); }

export default async function SchedulePage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile || !["manager","office"].includes(profile.role)) redirect("/");
  const params = await searchParams;
  const today = ctToday();
  const focus = validDate(params.day) ? params.day! : validDate(params.week) ? params.week! : today;
  const monthStart = firstOfMonth(focus);
  const gridStart = mondayOf(monthStart);
  const gridEnd = shift(mondayOf(lastOfMonth(monthStart)),6);
  const dayCount = Math.round((dateAt(gridEnd).getTime()-dateAt(gridStart).getTime())/86400000)+1;
  const days = Array.from({ length:dayCount },(_,i)=>shift(gridStart,i));
  const selectedDay = focus;
  const [rawCustomers,technicians,jobs,needsScheduling] = await Promise.all([getCustomers(),getActiveTechnicians(),getCalendarJobs(),getNeedsSchedulingJobs()]);
  const customers = uniqueCustomers(rawCustomers.filter((c)=>c.name!=="Chill Pros Team"));
  const selectedCustomer = customers.some((customer)=>customer.id===params.customer) ? params.customer : "";
  const parsed = jobs.map((job)=>({job,slot:parseWindow(job.scheduledWindow)})).filter((entry)=>entry.slot).sort((a,b)=>(a.slot!.start).localeCompare(b.slot!.start));
  const onDay = (day: string) => parsed.filter((entry)=>entry.slot!.date===day);
  const scheduledThisMonth = parsed.filter((entry)=>entry.slot!.date>=monthStart && entry.slot!.date<=lastOfMonth(monthStart));
  const selectedJobs = onDay(selectedDay);
  const previousMonth = addMonths(monthStart,-1), nextMonth = addMonths(monthStart,1);
  const newCallHref = (date: string) => { const q = new URLSearchParams({ date, from: "schedule" }); if (selectedCustomer) q.set("customer", selectedCustomer); return `/jobs/new?${q.toString()}`; };
  const dayHref = (date: string) => `/schedule?day=${date}`;
  const navButton = "ds-btn";

  return <AppShell title="Schedule">
    <div className="space-y-4">
      {/* One form starts every service call: /jobs/new, prefilled with the selected day and any just-added customer. */}
      <Link href={newCallHref(selectedDay)} className="ds-btn ds-btn-primary ds-btn-lg w-full">
        <Plus className="h-6 w-6" aria-hidden="true" />New service call
      </Link>

      <section className="ds-card ds-card-pad flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-tight">{labelMonth(monthStart)}</p>
          <p className="ds-muted text-sm">{scheduledThisMonth.length} scheduled</p>
        </div>
        <nav aria-label="Change month" className="flex gap-2">
          <Link href={`/schedule?week=${previousMonth}`} className={navButton} aria-label="Previous month"><ChevronLeft className="h-4 w-4" aria-hidden="true" />Prev</Link>
          <Link href="/schedule" className={`${navButton} ds-btn-primary`}>Today</Link>
          <Link href={`/schedule?week=${nextMonth}`} className={navButton} aria-label="Next month">Next<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>
        </nav>
        {params.success ? <p className="w-full rounded-xl border border-[var(--cp-success)] px-3 py-2 text-sm font-medium text-[var(--cp-success)]">{params.success}</p> : null}
        {params.warning ? <p className="w-full rounded-xl border border-[var(--cp-warning)] px-3 py-2 text-sm font-medium text-[var(--cp-warning)]">{params.warning}</p> : null}
        {params.error ? <p className="w-full rounded-xl border border-[var(--cp-danger)] px-3 py-2 text-sm font-medium text-[var(--cp-danger)]">{params.error}</p> : null}
      </section>

      <section id="needs-scheduling" aria-labelledby="needs-scheduling-title" className="ds-card ds-card-pad">
        <div className="ds-section-head">
          <h2 id="needs-scheduling-title" className="ds-title">Needs scheduling</h2>
          <span className={`ds-badge ${needsScheduling.length?"ds-badge-amber":"ds-badge-gray"}`}>{needsScheduling.length}</span>
        </div>
        {needsScheduling.length===0 ? <p className="ds-empty">Nothing waiting</p> : <ul className="space-y-2">{needsScheduling.map(job=>{
          const deposit = job.downPaymentAmount>0 ? (job.downPaymentPaid ? {text:"Down payment paid",tone:"ds-badge-green"} : {text:`Waiting on $${job.downPaymentAmount.toFixed(2)} down payment`,tone:"ds-badge-amber"}) : null;
          return <li key={job.id} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{job.customerName}</p>
                <p className="ds-muted truncate text-[13px]">{[job.jobNumber, job.quoteNumber?`${job.quoteNumber}${job.quoteApproved?" approved":""}`:null, shortLocation(job.location)].filter(Boolean).join(" · ")}</p>
              </div>
              {deposit?<span className={`ds-badge ${deposit.tone}`}>{deposit.text}</span>:null}
            </div>
            <details className="group mt-2.5">
              <summary className="ds-btn w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden"><span className="group-open:hidden">Schedule</span><span className="hidden group-open:inline">Close</span></summary>
              <form data-no-draft action={rescheduleJobAction} className="mt-2.5 grid gap-3 sm:grid-cols-4">
                <input type="hidden" name="jobId" value={job.id}/><input type="hidden" name="week" value={selectedDay}/>
                <label className={label}>Date<input required name="date" type="date" defaultValue={selectedDay} className={field}/></label>
                <label className={label}>Start<select required name="start" defaultValue="09:00" className={field}>{TIMES.map(t=><option key={t} value={t}>{displayTime(t)}</option>)}</select></label>
                <label className={label}>End<select required name="end" defaultValue="11:00" className={field}>{TIMES.map(t=><option key={t} value={t}>{displayTime(t)}</option>)}</select></label>
                <label className={label}>Technician<select name="assignedTechId" defaultValue={job.assignedTechId??""} className={field}><option value="">Assign later</option>{technicians.map(t=><option key={t.id} value={t.id}>{t.fullName}</option>)}</select></label>
                <button type="submit" className="ds-btn ds-btn-primary sm:col-span-4">Put on schedule</button>
              </form>
              <Link href={`/jobs/${job.id}`} className="ds-link">Open job</Link>
            </details>
          </li>;
        })}</ul>}
      </section>

      <section aria-label={`${labelMonth(monthStart)} calendar`} className="ds-card p-2 sm:p-3">
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">{WEEKDAY_LABELS.map(day=><p key={day} className="ds-muted text-center text-[11px] font-semibold uppercase tracking-wide">{day}</p>)}</div>
        <div className="mt-1.5 grid grid-cols-7 gap-1 sm:gap-1.5">{days.map(day=>{
          const dayJobs=onDay(day);
          const inMonth=day>=monthStart&&day<=lastOfMonth(monthStart);
          const isToday=day===today, selected=day===selectedDay;
          return <Link key={day} href={dayHref(day)} aria-current={selected?"date":undefined} aria-label={`${labelDay(day)}, ${dayJobs.length} scheduled`} className={`flex min-h-[64px] min-w-0 flex-col overflow-hidden rounded-lg border p-1 text-left transition sm:min-h-[104px] sm:p-1.5 ${selected?"border-[var(--cp-accent)] bg-[var(--cp-raised)] ring-2 ring-[var(--cp-accent)]":"border-[var(--ds-line)] bg-[var(--cp-field)] hover:border-[var(--ds-line-strong)]"} ${inMonth?"":"opacity-45"}`}>
            <span className="flex items-center justify-between gap-1">
              <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold ${isToday?"bg-[var(--cp-action)] text-white":""}`}>{dayNumber(day)}</span>
              {dayJobs.length?<span className="rounded-full bg-[var(--cp-raised)] px-1.5 text-[10px] font-bold text-[var(--cp-accent)] sm:hidden">{dayJobs.length}</span>:null}
            </span>
            <span className="mt-1 hidden min-w-0 space-y-0.5 sm:block">
              {dayJobs.slice(0,MAX_CHIPS).map(({job,slot})=>{ const meeting=isMeeting(job.scope); return <span key={job.id} className={`ds-badge !flex !rounded !px-1 !py-0.5 !text-[11px] leading-tight ${meeting?"ds-badge-amber":"ds-badge-blue"}`}><span className="truncate">{shortTime(slot!.start)} {meeting?meetingTitle(job.scope):job.customerName}</span></span>; })}
              {dayJobs.length>MAX_CHIPS?<span className="ds-muted block px-1 text-[10px] font-semibold">+{dayJobs.length-MAX_CHIPS} more</span>:null}
            </span>
          </Link>;
        })}</div>
      </section>

      <section aria-labelledby="day-title" className="ds-card ds-card-pad">
        <div className="ds-section-head">
          <div className="min-w-0">
            <h2 id="day-title" className="ds-title">{selectedDay===today?"Today":labelDay(selectedDay)}</h2>
            {selectedDay===today?<p className="ds-muted text-sm">{labelDay(selectedDay)}</p>:null}
          </div>
          <span className="ds-badge ds-badge-blue">{selectedJobs.length}</span>
        </div>
        {selectedJobs.length===0 ? <div className="ds-empty">Nothing scheduled. <Link href={newCallHref(selectedDay)} className="ds-link">Add a call</Link></div> : <ul className="ds-list">{selectedJobs.map(({job,slot})=>{
          const meeting=isMeeting(job.scope);
          const who=meeting?"Team meeting":job.assignedTechName?firstName(job.assignedTechName):"Unassigned";
          return <li key={job.id} className="border-t border-[var(--ds-line)] py-3 first:border-t-0">
            <div className="flex items-start gap-3">
              <span className="w-[76px] shrink-0 text-sm font-bold leading-tight tabular-nums text-[var(--cp-accent)]">{displayTime(slot!.start)}<span className="ds-muted block text-xs font-medium">to {displayTime(slot!.end)}</span></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{meeting?meetingTitle(job.scope):job.customerName}</p>
                <p className="ds-muted truncate text-[13px]">{[shortLocation(job.location), who].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <details className="group min-w-0 open:order-last open:col-span-3">
                <summary className="ds-btn w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden"><span className="group-open:hidden">Edit</span><span className="hidden group-open:inline">Close</span></summary>
                <form data-no-draft action={rescheduleJobAction} className="mt-2.5 grid gap-3 sm:grid-cols-4">
                  <input type="hidden" name="jobId" value={job.id}/><input type="hidden" name="week" value={selectedDay}/>
                  <label className={label}>Date<input required name="date" type="date" defaultValue={slot!.date} className={field}/></label>
                  <label className={label}>Start<select required name="start" defaultValue={slot!.start} className={field}>{TIMES.map(t=><option key={t} value={t}>{displayTime(t)}</option>)}</select></label>
                  <label className={label}>End<select required name="end" defaultValue={slot!.end} className={field}>{TIMES.map(t=><option key={t} value={t}>{displayTime(t)}</option>)}</select></label>
                  {!meeting?<label className={label}>Technician<select name="assignedTechId" defaultValue={job.assignedTechId??""} className={field}><option value="">Keep current</option>{technicians.map(t=><option key={t.id} value={t.id}>{t.fullName}</option>)}</select></label>:<input type="hidden" name="assignedTechId" value=""/>}
                  <button type="submit" className="ds-btn ds-btn-primary sm:col-span-4">Save changes</button>
                </form>
              </details>
              {!meeting?<Link href={`/jobs/${job.id}`} className="ds-btn">Open</Link>:null}
              <ScheduleDeleteButton jobId={job.id} week={selectedDay}/>
            </div>
          </li>;
        })}</ul>}
      </section>

      <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
        <details className="ds-card ds-card-pad group">
          <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between font-semibold">Add customer<ChevronDown className="h-5 w-5 transition group-open:rotate-180" aria-hidden="true" /></summary>
          <form action={createScheduleCustomerAction} className="mt-2 grid gap-2" data-draft-key={`schedule:customer:${monthStart}`} data-draft-label="New schedule customer" noValidate><input type="hidden" name="week" value={selectedDay}/><input required name="name" placeholder="Customer / business name" aria-label="Customer / business name" className={field}/><input name="phone" type="tel" placeholder="Phone" aria-label="Phone" className={field}/><input name="email" type="email" placeholder="Email" aria-label="Email" className={field}/><input name="address" placeholder="Address" aria-label="Address" className={field}/><button type="submit" className="ds-btn ds-btn-primary">Add customer</button></form>
        </details>
        <details className="ds-card ds-card-pad group">
          <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between font-semibold">Team meeting<ChevronDown className="h-5 w-5 transition group-open:rotate-180" aria-hidden="true" /></summary>
          <form action={createTeamMeetingAction} className="mt-2 grid gap-2 sm:grid-cols-2" data-draft-key={`schedule:meeting:${monthStart}`} data-draft-label="New team meeting" noValidate><input type="hidden" name="week" value={selectedDay}/><input required name="title" placeholder="Meeting title" aria-label="Meeting title" className={`${field} sm:col-span-2`}/><label className={`${label} sm:col-span-2`}>Date<input required name="date" type="date" defaultValue={selectedDay} className={field}/></label><label className={label}>Start<select required name="start" defaultValue="10:00" className={field}>{TIMES.map(t=><option key={t} value={t}>{displayTime(t)}</option>)}</select></label><label className={label}>End<select required name="end" defaultValue="10:30" className={field}>{TIMES.map(t=><option key={t} value={t}>{displayTime(t)}</option>)}</select></label><input name="location" placeholder="Where" aria-label="Where" className={field}/><input name="attendees" placeholder="Who" aria-label="Who" className={field}/><ScheduleSubmitButton label="Save meeting" /></form>
        </details>
      </div>
    </div>
  </AppShell>;
}
