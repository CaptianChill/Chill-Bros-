import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, MapPin, Plus } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { DispatchAssignRow } from "@/components/dispatch-assign-row";
import { DispatchPanel } from "@/components/dispatch-panel";
import { DispatchIntelligence } from "@/components/dispatch-intelligence";
import { EN_ROUTE_STATUSES, JobStatusChip, ON_SITE_STATUSES } from "@/components/job-status-chip";
import { JobAssetReturnPanel } from "@/components/job-asset-return-panel";
import { LiveOfficeRefresh } from "@/components/live-office-refresh";
import { SectionCard } from "@/components/section-card";
import { getEquipment } from "@/lib/chillbros/equipment-queries";
import { getCustomers } from "@/lib/chillbros/queries";
import { getActiveTechnicians, getDispatchJobs } from "@/lib/chillbros/operations-queries";
import { getCalendarJobs } from "@/lib/chillbros/schedule-queries";
import { addDays, ctToday, dayParts, displayTime, parseWindow } from "@/lib/chillbros/schedule-window";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { createServiceRoleClient } from "@/lib/supabase/service-client";

export const dynamic = "force-dynamic";

const CLOSED_STATUSES = ["paid", "completed", "cancelled"];
const DAYS_SHOWN = 5;

type Props = { searchParams: Promise<{ day?: string }> };

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2)).toUpperCase();
}

const LIVE_STATUS_MS = 12 * 60 * 60 * 1000;

export default async function DispatchPage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile || !["manager", "office"].includes(profile.role)) redirect("/");

  const [customers, technicians, jobs, calendarJobs, equipment] = await Promise.all([
    getCustomers(),
    getActiveTechnicians(),
    getDispatchJobs(250),
    getCalendarJobs(),
    getEquipment(),
  ]);

  const today = ctToday();
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));
  const params = await searchParams;
  const selectedDay = days.includes(params.day ?? "") ? params.day! : today;

  const isOpen = (status: string) => !CLOSED_STATUSES.includes(status);
  const dayJobs = calendarJobs.filter((job) => parseWindow(job.scheduledWindow)?.date === selectedDay && isOpen(job.status));
  const jobsOnDay = (date: string) => calendarJobs.filter((job) => parseWindow(job.scheduledWindow)?.date === date && isOpen(job.status)).length;

  // Unassigned: open calls requested for the selected day, then open calls
  // with no requested time yet (they need a tech whichever day is picked).
  const unassignedForDay = dayJobs
    .filter((job) => !job.assignedTechId)
    .sort((a, b) => (parseWindow(a.scheduledWindow)?.start ?? "").localeCompare(parseWindow(b.scheduledWindow)?.start ?? ""));
  const unassignedNoTime = jobs.filter((job) => isOpen(job.status) && !job.assignedTechId && !parseWindow(job.scheduledWindow));
  const unassigned = [...unassignedForDay, ...unassignedNoTime];

  const openJobs = jobs.filter((job) => isOpen(job.status));
  const activeJobIds = openJobs.map((job) => job.id);
  const { data: locationEvents } = activeJobIds.length ? await createServiceRoleClient().from("chillbros_workflow_events").select("job_id,message,created_at").eq("stage","tech_location").in("job_id",activeJobIds).order("created_at",{ascending:false}).limit(250) : { data: [] };
  const latestLocation = new Map<string,{lat:number;lon:number;at:string}>();
  for (const event of locationEvents ?? []) { try { const payload=JSON.parse(event.message); const job=openJobs.find((j)=>j.id===event.job_id); if(job?.assignedTechId&&!latestLocation.has(job.assignedTechId)&&Number.isFinite(payload.lat)&&Number.isFinite(payload.lon)) latestLocation.set(job.assignedTechId,{lat:payload.lat,lon:payload.lon,at:payload.at||event.created_at}); } catch {} }
  const techRows = technicians.map((tech) => {
    const count = dayJobs.filter((job) => job.assignedTechId === tech.id).length;
    // Only a call that is live right now (scheduled today or touched in the last 12h) puts a
    // tech "On site" / "En route". An old call left In progress weeks ago must not.
    const isLive = (job: (typeof openJobs)[number]) => parseWindow(job.scheduledWindow)?.date === today || (job.updatedAt ? Date.now() - new Date(job.updatedAt).getTime() < LIVE_STATUS_MS : false);
    const onSite = openJobs.find((job) => job.assignedTechId === tech.id && ON_SITE_STATUSES.includes(job.status) && isLive(job));
    const enRoute = openJobs.find((job) => job.assignedTechId === tech.id && EN_ROUTE_STATUSES.includes(job.status) && isLive(job));
    const liveJob = onSite ?? enRoute ?? null;
    const status = onSite ? `On site · ${onSite.customerName}` : enRoute ? `En route · ${enRoute.customerName}` : "Available";
    return { tech, count, status, busy: Boolean(liveJob), liveJobId: liveJob?.id ?? null, location: latestLocation.get(tech.id) ?? null };
  });
  const barMax = Math.max(4, ...techRows.map((row) => row.count));
  const techOptions = technicians.map((tech) => ({ id: tech.id, fullName: tech.fullName }));

  return (
    <AppShell title="Dispatch">
      <LiveOfficeRefresh />
      <div className="space-y-4">
        <Link href={selectedDay === today ? "/jobs/new" : `/jobs/new?date=${selectedDay}`} className="ds-btn ds-btn-primary ds-btn-lg w-full">
          <Plus className="h-6 w-6" aria-hidden="true" />
          New call
        </Link>
        <nav aria-label="Choose day" className="grid grid-cols-5 gap-2">
          {days.map((date, i) => {
            const { weekday, day, label } = dayParts(date);
            const selected = date === selectedDay;
            const count = jobsOnDay(date);
            return (
              <Link
                key={date}
                href={i === 0 ? "/dispatch" : `/dispatch?day=${date}`}
                aria-current={selected ? "date" : undefined}
                aria-label={`${label}, ${count} job${count === 1 ? "" : "s"}`}
                className={`flex min-h-[72px] flex-col items-center justify-center rounded-xl border text-center transition ${
                  selected
                    ? "border-[var(--cp-accent)] bg-[var(--cp-action)] text-white"
                    : "border-[var(--ds-line)] bg-[var(--cp-surface)] hover:border-[var(--ds-line-strong)]"
                }`}
              >
                <span className="text-xs font-semibold uppercase">{i === 0 ? "Today" : weekday}</span>
                <span className="text-2xl font-bold leading-tight tabular-nums">{day}</span>
                <span className="text-[11px] opacity-80">{count} job{count === 1 ? "" : "s"}</span>
              </Link>
            );
          })}
        </nav>

        <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <section aria-labelledby="unassigned-title" className="ds-card ds-card-pad">
            <div className="ds-section-head">
              <h2 id="unassigned-title" className="ds-title">Unassigned</h2>
              <span className={`ds-badge ${unassigned.length ? "ds-badge-amber" : "ds-badge-green"}`}>{unassigned.length}</span>
            </div>
            {unassigned.length === 0 ? (
              <p className="ds-empty">All assigned</p>
            ) : (
              <ul className="space-y-2">
                {unassigned.map((job) => {
                  const slot = parseWindow(job.scheduledWindow);
                  return (
                    <li key={job.id} className="rounded-xl border border-l-[3px] border-[var(--ds-line)] border-l-[var(--cp-warning)] bg-[var(--cp-field)] p-3">
                      <Link href={`/jobs/${job.id}`} className="block min-w-0">
                        <span className="block text-sm font-bold text-[var(--cp-warning)]">
                          {slot ? `${displayTime(slot.start)}–${displayTime(slot.end)}` : "No time"}
                        </span>
                        <span className="block truncate font-semibold">{job.customerName}</span>
                        <span className="ds-muted block truncate text-[13px]">{job.scope?.trim() || "No complaint"}</span>
                      </Link>
                      <DispatchAssignRow jobId={job.id} customerName={job.customerName} technicians={techOptions} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="technicians-title" className="ds-card ds-card-pad">
            <div className="ds-section-head">
              <h2 id="technicians-title" className="ds-title">Board</h2>
              <span className="ds-muted text-sm">{dayParts(selectedDay).weekday} {dayParts(selectedDay).day}</span>
            </div>
            {techRows.length === 0 ? (
              <p className="ds-empty">No active technicians</p>
            ) : (
              <ul className="space-y-2">
                {techRows.map(({ tech, count, status, busy, liveJobId, location }) => {
                  const lane = dayJobs
                    .filter((job) => job.assignedTechId === tech.id)
                    .sort((a, b) => (parseWindow(a.scheduledWindow)?.start ?? "").localeCompare(parseWindow(b.scheduledWindow)?.start ?? ""));
                  return (
                    <li key={tech.id} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3">
                      <div className="flex items-center gap-3">
                        <span aria-hidden="true" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--cp-raised)] text-xs font-bold text-[var(--cp-accent)]">
                          {initialsFor(tech.fullName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{tech.fullName}</p>
                          <p className="truncate text-xs">
                            {liveJobId ? <Link href={`/jobs/${liveJobId}`} className="font-semibold text-[var(--cp-success)] underline underline-offset-2">{status}</Link> : <span className={busy ? "font-semibold text-[var(--cp-success)]" : "ds-muted"}>{status}</span>}
                          </p>
                        </div>
                        <span className={`ds-badge shrink-0 ${count > 0 ? "ds-badge-blue" : "ds-badge-gray"}`} aria-label={`${count} job${count === 1 ? "" : "s"} of ${barMax}`}>
                          {count} job{count === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--cp-raised)]">
                        <div className="h-full rounded-full bg-[var(--cp-action)]" style={{ width: `${(count / barMax) * 100}%` }} />
                      </div>
                      {location ? (
                        <a href={`https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lon}`} target="_blank" rel="noreferrer" className="ds-link">
                          <MapPin className="h-4 w-4" aria-hidden="true" />
                          Map {new Date(location.at).toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" })}
                        </a>
                      ) : null}
                      {lane.length ? (
                        <div className="ds-list mt-1">
                          {lane.map((job) => {
                            const slot = parseWindow(job.scheduledWindow);
                            return (
                              <Link key={job.id} href={`/jobs/${job.id}`} className="ds-row">
                                <span className="w-[68px] shrink-0 text-sm font-bold tabular-nums text-[var(--cp-accent)]">{slot ? displayTime(slot.start) : ""}</span>
                                <span className="ds-row-main"><span className="ds-row-title block text-sm">{job.customerName}</span></span>
                                <JobStatusChip status={job.status} assigned />
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <details className="group mt-4">
        <summary className="ds-btn w-full cursor-pointer list-none">
          More tools
          <ChevronDown className="h-5 w-5 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-4 space-y-4">
          <SectionCard title="Recommendations"><DispatchIntelligence jobs={jobs} technicians={technicians} /></SectionCard>
          <SectionCard title="All jobs"><DispatchPanel customers={customers} technicians={technicians} jobs={jobs} /></SectionCard>
          <SectionCard title="Assets & returns"><JobAssetReturnPanel jobs={jobs} equipment={equipment} technicians={technicians} /></SectionCard>
        </div>
      </details>
    </AppShell>
  );
}
