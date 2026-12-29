import Link from "next/link";
import { ChevronDown, ChevronRight, ClipboardList, ReceiptText, UserRound, Wrench } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { JobStatusChip } from "@/components/job-status-chip";
import { LinkJobToUnit } from "@/components/link-job-to-unit";
import { getCustomerProfile } from "@/lib/chillbros/customer-profile";
import { getEquipmentServiceRecord } from "@/lib/chillbros/equipment-service-record";
import { getJob } from "@/lib/chillbros/queries";
import { displayTime, parseWindow } from "@/lib/chillbros/schedule-window";
import type { JobStatus } from "@/lib/chillbros/types";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

const when = (value: string) => new Date(value).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const dateOnly = (value: string) => new Date(value).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" });
const label = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** The visit date: the scheduled day when there is one, otherwise when the call was created. */
function visitDate(scheduledWindow: string | null, createdAt: string) {
  const slot = parseWindow(scheduledWindow);
  if (!slot) return { sortKey: createdAt, date: dateOnly(createdAt), time: null as string | null };
  const date = new Date(`${slot.date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
  return { sortKey: `${slot.date}T${slot.start}`, date, time: `${displayTime(slot.start)}–${displayTime(slot.end)}` };
}

export default async function EquipmentServiceRecordPage({ params }: Props) {
  const [{ id }, profile] = await Promise.all([params, getCurrentStaffProfile()]);
  if (!profile) redirect("/sign-in");
  if (!["manager", "office", "technician"].includes(profile.role)) redirect("/");

  const record = await getEquipmentServiceRecord(id);
  if (!record) notFound();
  const { equipment, jobs, events } = record;
  const canLink = profile.role === "manager" || profile.role === "office";

  // Parts replaced on each visit, from the existing job record.
  const partsByJob = new Map((await Promise.all(jobs.map(async (job) => [job.id, (await getJob(job.id))?.parts ?? []] as const))));
  const history = jobs
    .map((job) => ({ job, visit: visitDate(job.scheduledWindow, job.createdAt), parts: partsByJob.get(job.id) ?? [] }))
    .sort((a, b) => b.visit.sortKey.localeCompare(a.visit.sortKey));

  const linkedIds = new Set(jobs.map((job) => job.id));
  const linkable = canLink
    ? ((await getCustomerProfile(equipment.customerId))?.jobs ?? [])
        .filter((job) => !linkedIds.has(job.id) && !["paid", "cancelled"].includes(job.status))
        .map((job) => ({ id: job.id, label: [job.jobNumber, visitDate(job.scheduledWindow, job.createdAt).date, job.scope].filter(Boolean).join(" · ").slice(0, 90) }))
    : [];

  const unitName = [equipment.manufacturer, equipment.model].filter(Boolean).join(" ") || equipment.equipmentType;
  const details: [string, string | null][] = [
    ["Type", equipment.equipmentType],
    ["Manufacturer", equipment.manufacturer],
    ["Model", equipment.model],
    ["Serial #", equipment.serialNumber],
    ["Refrigerant", equipment.refrigerant],
    ["Asset tag", equipment.assetTag],
  ];

  return (
    <AppShell title={unitName}>
      <div className="space-y-4">
        <section aria-labelledby="unit-title" className="ds-card ds-card-pad">
          <div className="ds-section-head">
            <h2 id="unit-title" className="ds-title">Unit</h2>
            {canLink ? (
              <Link href={`/customers/${equipment.customerId}`} className="ds-link">
                {equipment.customerName}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <span className="ds-muted text-sm font-semibold">{equipment.customerName}</span>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
            {details.map(([term, value]) => (
              <div key={term}>
                <dt className="ds-label">{term}</dt>
                <dd className={`break-words font-semibold ${value ? "" : "ds-muted"}`}>{value || "Not recorded"}</dd>
              </div>
            ))}
          </dl>
          {equipment.notes ? <p className="mt-3 border-t border-[var(--ds-line)] pt-3 text-sm">{equipment.notes}</p> : null}
        </section>

        <section aria-labelledby="history-title" className="ds-card ds-card-pad">
          <div className="ds-section-head">
            <h2 id="history-title" className="ds-title">Service history</h2>
            <span className="ds-badge ds-badge-blue">{jobs.length}</span>
          </div>
          {history.length === 0 ? (
            <p className="ds-empty">No visits yet.</p>
          ) : (
            <ol className="space-y-2">
              {history.map(({ job, visit, parts }) => (
                <li key={job.id}>
                  <Link href={`/jobs/${job.id}`} className="block rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3 hover:border-[var(--ds-line-strong)]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-bold">{visit.date}</p>
                        {visit.time ? <p className="ds-muted text-[13px] font-semibold">{visit.time}</p> : null}
                      </div>
                      <JobStatusChip status={job.status as JobStatus} assigned={Boolean(job.technicianName)} />
                    </div>
                    <p className="mt-1.5 font-semibold">{job.scope || "Service call"}</p>
                    {job.workPerformed ? <p className="mt-1 text-sm">{job.workPerformed}</p> : null}
                    {parts.length ? (
                      <ul aria-label="Parts replaced" className="mt-2 space-y-1 rounded-lg border border-[var(--ds-line)] px-2.5 py-2">
                        {parts.map((part) => (
                          <li key={part.id} className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="min-w-0 font-semibold">
                              {part.name}
                              {part.partNumber ? <span className="ds-muted font-medium"> · Part # {part.partNumber}</span> : null}
                            </span>
                            <span className="shrink-0 font-semibold">× {part.quantity}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] ds-muted">
                      <span className="inline-flex items-center gap-1"><UserRound className="h-3.5 w-3.5" aria-hidden="true" />{job.technicianName ?? "Unassigned"}</span>
                      <span className="inline-flex items-center gap-1"><Wrench className="h-3.5 w-3.5" aria-hidden="true" />{job.laborHours} hr labor · {job.driveHours} hr drive</span>
                      <span className="inline-flex items-center gap-1"><ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />{job.invoiceNumber ?? "No invoice"}{job.paymentStatus ? ` · ${label(job.paymentStatus)}` : ""}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          {canLink ? (
            <div className="mt-3 border-t border-[var(--ds-line)] pt-3">
              <LinkJobToUnit equipmentId={equipment.id} jobs={linkable} />
            </div>
          ) : null}
        </section>
      </div>

      {events.length > 0 ? (
        <details className="group mt-3.5">
          <summary className="ds-card flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 font-semibold">
            <span className="inline-flex items-center gap-2"><ClipboardList className="h-4 w-4" aria-hidden="true" />Activity log ({events.length})</span>
            <ChevronDown className="h-5 w-5 transition group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="ds-card ds-list mt-2 px-4">
            {events.slice(0, 60).map((event) => (
              <li key={event.id} className="border-t border-[var(--ds-line)] py-2.5 first:border-t-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{label(event.stage)}</p>
                  <p className="ds-muted text-[13px]">{when(event.createdAt)}</p>
                </div>
                <p className="mt-0.5 text-sm">{event.message}</p>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </AppShell>
  );
}
