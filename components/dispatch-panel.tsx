"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Archive, CalendarPlus, CheckCircle2, ChevronDown, MapPin, Save, UserPlus, Users, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";

import { archiveUnusedCallAction, cancelCallAction, closeCallAction } from "@/lib/chillbros/job-admin-actions";
import { createCustomerAction } from "@/lib/chillbros/operations";
import { updateDispatchJobV2Action } from "@/lib/chillbros/job-workflow-v2";
import { JOB_STATUS_LABELS, type Customer, type JobStatus } from "@/lib/chillbros/types";
import type { ActiveTechnician, DispatchJob } from "@/lib/chillbros/operations-queries";

const EDITABLE_STATUSES: JobStatus[] = ["scheduled", "in_progress"];
const CLOSED_STATUSES: JobStatus[] = ["paid", "completed", "cancelled"];
const box = "rounded-xl border border-[var(--ds-line)] bg-[var(--cp-surface)] p-4";

function stageGroup(job: DispatchJob) {
  const stage = `${job.status} ${job.workflowStage}`.toLowerCase();
  if (!job.assignedTechId) return "unassigned";
  if (CLOSED_STATUSES.includes(job.status)) return "closed";
  if (job.status === "work_complete" || job.status === "ready_to_invoice") return "billing";
  if (stage.includes("invoice") || stage.includes("billing") || stage.includes("payment")) return "billing";
  if (stage.includes("approval") || stage.includes("parts") || stage.includes("return")) return "waiting";
  if (stage.includes("progress") || stage.includes("route") || stage.includes("arriv") || stage.includes("diagnos") || stage.includes("repair")) return "field";
  return "scheduled";
}

// `customers` stays in the props so existing callers keep working; the panel
// no longer creates calls itself.
export function DispatchPanel({ technicians, jobs }: { customers: Customer[]; technicians: ActiveTechnician[]; jobs: DispatchJob[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [newCustomer, setNewCustomer] = useState({ name: "", address: "", phone: "", email: "" });

  const openJobs = useMemo(() => jobs.filter((job) => !CLOSED_STATUSES.includes(job.status)), [jobs]);
  const closedJobs = useMemo(() => jobs.filter((job) => CLOSED_STATUSES.includes(job.status)), [jobs]);
  const unassigned = useMemo(() => openJobs.filter((job) => !job.assignedTechId), [openJobs]);
  const fieldJobs = useMemo(() => openJobs.filter((job) => stageGroup(job) === "field"), [openJobs]);
  const waitingJobs = useMemo(() => openJobs.filter((job) => stageGroup(job) === "waiting"), [openJobs]);
  const billingJobs = useMemo(() => openJobs.filter((job) => stageGroup(job) === "billing"), [openJobs]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) => {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      let result;
      try { result = await fn(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Call update failed."); return; }
      if (!result.ok) return setError(result.error ?? "Action failed.");
      after?.();
      setMessage(success);
      router.refresh();
    });
  };

  const saveJob = (job: DispatchJob, assignedTechId: string, status: JobStatus, scheduledWindow: string) => run(
    () => updateDispatchJobV2Action({
      jobId: job.id,
      assignedTechId: assignedTechId || null,
      status,
      location: job.location ?? "",
      scope: job.scope ?? "",
      workPerformed: job.workPerformed ?? "",
      scheduledWindow,
    }),
    "Dispatch updated."
  );

  return <div className="space-y-4">
    {error ? <div role="alert" className="rounded-xl border border-[var(--cp-danger)] px-4 py-3 text-sm">{error}</div> : null}
    {message ? <div role="status" className="rounded-xl border border-[var(--cp-success)] px-4 py-3 text-sm text-[var(--cp-success)]">{message}</div> : null}

    <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
      <Metric label="Unassigned" value={unassigned.length} />
      <Metric label="Scheduled" value={openJobs.filter((job) => stageGroup(job) === "scheduled").length} />
      <Metric label="In field" value={fieldJobs.length} />
      <Metric label="Waiting" value={waitingJobs.length} />
      <Metric label="Billing" value={billingJobs.length} />
    </div>

    <div className="grid gap-3 xl:grid-cols-[0.9fr_1.1fr] xl:items-start">
      <details className={box}>
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-semibold"><UserPlus className="h-4 w-4 text-[var(--cp-accent)]" />Add customer</span>
          <ChevronDown className="ds-muted h-4 w-4" />
        </summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} placeholder="Customer / business" aria-label="Customer / business" className="ds-field" />
          <input value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} placeholder="Phone" aria-label="Phone" className="ds-field" />
          <input value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} placeholder="Email" aria-label="Email" className="ds-field" />
          <input value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} placeholder="Address" aria-label="Address" className="ds-field" />
        </div>
        <button onClick={() => run(() => createCustomerAction(newCustomer), "Customer created.", () => setNewCustomer({ name: "", address: "", phone: "", email: "" }))} disabled={pending || !newCustomer.name.trim()} className="ds-btn mt-3 w-full">Create customer</button>
      </details>

      {/* Service calls are started in one place: the /jobs/new form. */}
      <Link href="/jobs/new" className="ds-btn ds-btn-primary"><CalendarPlus className="h-4 w-4" />New call</Link>
    </div>

    <section className={box}>
      <div className="ds-section-head"><h3 className="ds-title">Unassigned</h3><span className="ds-badge ds-badge-amber">{unassigned.length}</span></div>
      {unassigned.length ? <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{unassigned.map((job) => <JobCard key={job.id} job={job} technicians={technicians} pending={pending} onSave={saveJob} onClose={(id) => run(() => closeCallAction(id), "Call closed.")} onCancel={(id) => run(() => cancelCallAction(id), "Call cancelled.")} onArchive={(id) => run(() => archiveUnusedCallAction(id), "Unused call removed.")} />)}</div> : <p className="ds-empty">None</p>}
    </section>

    <section className={box}>
      <div className="ds-section-head"><h3 className="ds-title">Technicians</h3><Users className="h-5 w-5 text-[var(--cp-accent)]" /></div>
      <div className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        {technicians.map((tech) => {
          const techJobs = openJobs.filter((job) => job.assignedTechId === tech.id);
          return <div key={tech.id} className="rounded-xl border border-[var(--ds-line)] p-3">
            <div className="mb-3 flex items-center justify-between"><div><p className="font-semibold">{tech.fullName}</p><p className="ds-muted text-xs">{techJobs.length} active {techJobs.length === 1 ? "job" : "jobs"}</p></div><span className="ds-badge ds-badge-gray capitalize">{tech.role}</span></div>
            <div className="space-y-2">{techJobs.length ? techJobs.map((job) => <JobCard key={job.id} compact job={job} technicians={technicians} pending={pending} onSave={saveJob} onClose={(id) => run(() => closeCallAction(id), "Call closed.")} onCancel={(id) => run(() => cancelCallAction(id), "Call cancelled.")} onArchive={(id) => run(() => archiveUnusedCallAction(id), "Unused call removed.")} />) : <div className="ds-empty text-xs">No work</div>}</div>
          </div>;
        })}
      </div>
    </section>

    <section className={box}>
      <div className="ds-section-head"><h3 className="ds-title">Pipeline</h3></div>
      <div className="grid gap-3 xl:grid-cols-4">
        <PipelineColumn title="Scheduled" color="var(--cp-action)" jobs={openJobs.filter((job) => stageGroup(job) === "scheduled")} />
        <PipelineColumn title="In field" color="var(--cp-success)" jobs={fieldJobs} />
        <PipelineColumn title="Approval / parts" color="#c4a6ff" jobs={waitingJobs} />
        <PipelineColumn title="Billing" color="var(--cp-warning)" jobs={billingJobs} />
      </div>
    </section>

    {closedJobs.length ? <details className={box}><summary className="min-h-9 cursor-pointer text-sm font-semibold">Closed / cancelled ({closedJobs.length})</summary><div className="ds-list mt-2">{closedJobs.map((job) => <div key={job.id} className="ds-row"><div className="ds-row-main"><p className="ds-row-title">{job.customerName}</p><p className="ds-row-sub">{job.location ?? "No location"}</p></div><span className="ds-badge ds-badge-gray">{JOB_STATUS_LABELS[job.status]}</span></div>)}</div></details> : null}
  </div>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] px-3 py-3 text-center"><p className="text-2xl font-bold tabular-nums">{value}</p><p className="ds-label">{label}</p></div>;
}

function JobCard({ job, technicians, pending, onSave, onClose, onCancel, onArchive, compact = false }: { job: DispatchJob; technicians: ActiveTechnician[]; pending: boolean; onSave: (job: DispatchJob, tech: string, status: JobStatus, schedule: string) => void; onClose: (id: string) => void; onCancel: (id: string) => void; onArchive: (id: string) => void; compact?: boolean }) {
  const [assignedTechId, setAssignedTechId] = useState(job.assignedTechId ?? "");
  const [status, setStatus] = useState<JobStatus>(job.status);
  const [scheduledWindow, setScheduledWindow] = useState(job.scheduledWindow ?? "");

  return <details className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3">
    <summary className="cursor-pointer list-none">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-semibold">{job.customerName}</p><p className="ds-muted mt-1 flex items-center gap-1 truncate text-xs"><MapPin className="h-3 w-3 shrink-0" />{job.location ?? "No location"}</p>{!compact && job.scope ? <p className="ds-muted mt-2 line-clamp-2 text-xs">{job.scope}</p> : null}</div><span className="ds-badge ds-badge-blue shrink-0 capitalize">{job.workflowStage.replace(/_/g, " ")}</span></div>
    </summary>
    <div className="mt-3 space-y-2 border-t border-[var(--ds-line)] pt-3">
      <select value={assignedTechId} onChange={(e) => setAssignedTechId(e.target.value)} aria-label="Technician" className="ds-field"><option value="">Unassigned</option>{technicians.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</select>
      <div className="grid grid-cols-2 gap-2"><select value={status} onChange={(e) => setStatus(e.target.value as JobStatus)} aria-label="Status" className="ds-field">{!EDITABLE_STATUSES.includes(status) ? <option value={status}>{JOB_STATUS_LABELS[status]}</option> : null}{EDITABLE_STATUSES.map((s) => <option key={s} value={s}>{JOB_STATUS_LABELS[s]}</option>)}</select><input value={scheduledWindow} onChange={(e) => setScheduledWindow(e.target.value)} placeholder="Schedule" aria-label="Schedule" className="ds-field" /></div>
      <div className="grid grid-cols-2 gap-2"><button onClick={() => onSave(job, assignedTechId, status, scheduledWindow)} disabled={pending} className="ds-btn ds-btn-primary"><Save className="h-4 w-4" />Save</button><button onClick={() => onClose(job.id)} disabled={pending} className="ds-btn"><CheckCircle2 className="h-4 w-4 text-[var(--cp-success)]" />Close call</button><button onClick={() => { if (window.confirm("Cancel this call?")) onCancel(job.id); }} disabled={pending} className="ds-btn"><XCircle className="h-4 w-4 text-[var(--cp-warning)]" />Cancel</button><button onClick={() => { if (window.confirm("Delete this unused call?")) onArchive(job.id); }} disabled={pending || status !== "scheduled"} className="ds-btn"><Archive className="h-4 w-4 text-[var(--cp-danger)]" />Delete</button></div>
    </div>
  </details>;
}

function PipelineColumn({ title, color, jobs }: { title: string; color: string; jobs: DispatchJob[] }) {
  return <div className="rounded-xl border border-t-[3px] border-[var(--ds-line)] bg-[var(--cp-field)] p-3" style={{ borderTopColor: color }}><div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">{title}</p><span className="ds-muted text-xs">{jobs.length}</span></div><div className="space-y-2">{jobs.length ? jobs.slice(0, 8).map((job) => <div key={job.id} className="rounded-lg border border-[var(--ds-line)] bg-[var(--cp-surface)] p-2.5"><p className="truncate text-sm">{job.customerName}</p><p className="ds-muted mt-1 truncate text-[11px]">{job.assignedTechName ?? "Unassigned"} · {job.scheduledWindow ?? "No time"}</p></div>) : <p className="ds-muted py-4 text-center text-xs">None</p>}</div></div>;
}
