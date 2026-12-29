import Link from "next/link";
import { BadgeCheck, CalendarClock, Check, ChevronDown, ClipboardCheck, ClipboardList, CreditCard, FileText, MapPin, Play, ReceiptText, UserRound } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ChangeTechnician, CloseCallButton, NextStepButton, TechNotes } from "@/components/job-screen-actions";
import { JobPartsCard } from "@/components/job-parts-card";
import { JobStatusChip } from "@/components/job-status-chip";
import { JobTimeCard } from "@/components/job-time-card";
import { MediaAccordion } from "@/components/media-accordion";
import { WorkLocationTracker } from "@/components/work-location-tracker";
import { getPartsCatalog } from "@/lib/chillbros/queries";
import { SectionCard } from "@/components/section-card";
import { getActiveTechnicians } from "@/lib/chillbros/operations-queries";
import { getJobLifecycle } from "@/lib/chillbros/job-lifecycle-queries";
import { downPaymentBlocksWork, downPaymentLabel } from "@/lib/chillbros/down-payment-gate";
import { issueInvoiceForCompletedWorkAction, scheduleReturnVisitAction, startApprovedWorkAction } from "@/lib/chillbros/job-lifecycle-actions";
import { invoiceTotals } from "@/lib/chillbros/invoice-v2";
import { partsProHref } from "@/lib/chillbros/parts-pro";
import { ctToday, displayTime, parseWindow } from "@/lib/chillbros/schedule-window";
import { JOB_ACTIVE_STATUSES, JOB_STATUS_LABELS, type JobStatus } from "@/lib/chillbros/types";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { rescheduleJobAction } from "@/app/schedule/actions";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ success?: string; error?: string; invoice?: string }> };

const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
const when = (value: string) => new Date(value).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function stageLabel(stage: string) {
  return stage.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Progress stepper, mapped onto the existing job-status enum.
const STEPS = ["Scheduled", "On my way", "On site", "Work done", "Invoiced"] as const;
const ON_SITE: JobStatus[] = ["arrived", "in_progress", "diagnosing", "awaiting_approval", "approved", "parts_required", "return_visit_needed", "repairing"];
const WORK_DONE: JobStatus[] = ["work_complete", "ready_to_invoice", "completed"];

function currentStep(status: JobStatus, invoiceIssued: boolean) {
  if (invoiceIssued || status === "invoice_sent" || status === "paid") return 4;
  if (WORK_DONE.includes(status)) return 3;
  if (ON_SITE.includes(status)) return 2;
  if (status === "en_route") return 1;
  return 0;
}

// The field status each step moves to (the existing technician statuses).
const FIELD_NEXT: Record<number, { status: JobStatus; label: string }> = {
  0: { status: "en_route", label: "On my way" },
  1: { status: "arrived", label: "Arrived" },
  2: { status: "work_complete", label: "Mark work done" },
};

const TIMES = Array.from({ length: 29 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const primaryClass = "ds-btn ds-btn-primary ds-btn-lg w-full";
const fieldClass = "ds-field";

export default async function JobWorkspacePage({ params, searchParams }: Props) {
  const [{ id }, profile] = await Promise.all([params, getCurrentStaffProfile()]);
  if (!profile) redirect("/sign-in");

  const messages = await searchParams;
  const lifecycle = await getJobLifecycle(id);
  if (!lifecycle) notFound();
  if (profile.role === "technician" && lifecycle.job.assignedTechId !== profile.id) redirect("/technician");

  const canEditParts = profile.role === "manager" || (profile.role === "technician" && lifecycle.job.assignedTechId === profile.id);
  const [technicians, partsCatalog] = await Promise.all([
    profile.role === "technician" ? Promise.resolve([]) : getActiveTechnicians(),
    canEditParts ? getPartsCatalog() : Promise.resolve([]),
  ]);
  const { job, invoice, events, stage, nextAction } = lifecycle;
  const totals = invoice ? invoiceTotals(invoice) : null;
  const isOffice = profile.role === "manager" || profile.role === "office";
  const isField = profile.role === "manager" || profile.role === "technician";
  const invoiceIssued = Boolean(invoice?.issuedAt);
  const paid = invoice?.paymentStatus === "paid";
  const active = JOB_ACTIVE_STATUSES.includes(job.status);
  const step = currentStep(job.status, invoiceIssued);
  const slot = parseWindow(job.scheduledWindow);
  const fieldJob = { id: job.id, workPerformed: job.workPerformed, laborHours: job.laborHours, driveHours: job.driveHours };
  const quoteHref = `/jobs/${encodeURIComponent(job.id)}/quote`;
  const invoiceHref = `${quoteHref}?type=invoice`;
  const partsPro = partsProHref({ details: job.scope, back: `/jobs/${job.id}` });
  const fieldNext = FIELD_NEXT[step];
  // Parts and time stay editable after the call is closed while its invoice is
  // unpaid, so a new issue on an existing call can still be billed.
  const billingOpen = active || Boolean(invoice && !paid && invoice.status !== "void");
  const canEditInvoice = isOffice && Boolean(invoice && !paid && invoice.status !== "void" && !invoice.convertedInvoiceId);

  // The one primary action for the job's next step.
  let primary: React.ReactNode = null;
  if (active && fieldNext) {
    primary = isField ? (
      <NextStepButton job={fieldJob} nextStatus={fieldNext.status} label={fieldNext.label} />
    ) : (
      <p className="ds-card ds-card-pad text-center text-sm font-semibold">Next: {fieldNext.label} (technician)</p>
    );
  } else if (step === 3 && !invoiceIssued) {
    if (invoice?.status === "approved") {
      primary = (
        <form data-no-draft action={issueInvoiceForCompletedWorkAction}>
          <input type="hidden" name="jobId" value={job.id} />
          <input type="hidden" name="invoiceId" value={invoice.id} />
          <button type="submit" className={primaryClass}>
            <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            Create invoice
          </button>
        </form>
      );
    } else if (invoice?.status === "awaiting_approval" && isOffice) {
      primary = (
        <Link href={`/invoices?focus=${invoice.id}`} className={primaryClass}>
          <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
          Finalize invoice
        </Link>
      );
    } else if (!invoice && isField) {
      primary = (
        <Link href={invoiceHref} className={primaryClass}>
          <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
          Create invoice
        </Link>
      );
    }
  } else if (invoiceIssued && isOffice && invoice) {
    primary = (
      <Link href={`/invoices?focus=${invoice.id}`} className="ds-btn w-full">
        <ReceiptText className="h-5 w-5" aria-hidden="true" />
        {paid ? "Open paid invoice" : "Open invoice"}
      </Link>
    );
  }

  return (
    <AppShell title={job.customerName}>
      <div className="space-y-4">
        {messages.success ? <p role="status" className="ds-card ds-card-pad text-sm font-semibold !text-[var(--cp-success)]">{messages.success}</p> : null}
        {messages.error ? <p role="alert" className="ds-card ds-card-pad text-sm font-semibold">{messages.error}</p> : null}
        {messages.invoice ? <Link href={`/invoices?focus=${encodeURIComponent(messages.invoice)}`} className="ds-card ds-card-pad block text-sm font-semibold !text-[var(--cp-accent)] underline">Open invoice</Link> : null}

        <header className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words !text-2xl font-bold leading-tight">{job.customerName}</h2>
          <JobStatusChip status={job.status} assigned={Boolean(job.assignedTechId)} />
        </header>

        <section aria-label="Job progress" className="ds-card ds-card-pad">
          <ol className="grid grid-cols-5">
            {STEPS.map((label, index) => {
              const done = index < step || (index === step && index === STEPS.length - 1);
              const current = index === step && !done;
              return (
                <li key={label} className="relative flex flex-col items-center text-center">
                  {index > 0 ? <span aria-hidden="true" className={`absolute right-1/2 top-[15px] h-[3px] w-full ${index <= step ? "bg-[var(--cp-action)]" : "bg-[var(--cp-raised)]"}`} /> : null}
                  <span
                    aria-hidden="true"
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                      done ? "bg-[var(--cp-action)] text-white" : current ? "bg-[var(--cp-field)] text-[var(--cp-accent)] ring-4 ring-[var(--cp-accent)]" : "bg-[var(--cp-field)] text-[var(--cp-muted)] ring-1 ring-[var(--ds-line-strong)]"
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className={`mt-1.5 text-[12px] leading-tight ${done || current ? "font-bold" : "ds-muted font-medium"}`}>
                    {label}
                    <span className="sr-only">{done ? " (done)" : current ? " (current step)" : ""}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          {!active && !invoiceIssued ? <p className="ds-muted mt-3 text-center text-sm font-semibold">Call {JOB_STATUS_LABELS[job.status].toLowerCase()}</p> : null}
        </section>

        {primary}
        {profile.role === "technician" ? <WorkLocationTracker jobId={job.id} destination={job.location} active={["en_route","arrived","in_progress","diagnosing","repairing"].includes(job.status)} /> : null}

        <section aria-labelledby="details-title" className="ds-card ds-card-pad">
          <div className="ds-section-head"><h2 id="details-title" className="ds-title">Details</h2></div>
          <ul className="divide-y divide-[var(--ds-line)]">
            <li className="flex items-start gap-3 py-2.5">
              <ClipboardList className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="ds-label">Complaint</p>
                <p className="whitespace-pre-line font-semibold">{job.scope || "Not entered"}</p>
              </div>
            </li>
            <li className="flex min-h-[60px] items-center gap-3 py-2.5">
              <MapPin className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="ds-label">Address</p>
                <p className="font-semibold">{job.location || "No address saved"}</p>
              </div>
              {job.location ? (
                <a href={`https://maps.apple.com/?q=${encodeURIComponent(job.location)}`} target="_blank" rel="noreferrer" className="ds-btn ds-btn-primary shrink-0">
                  Directions
                </a>
              ) : null}
            </li>
            <li className="flex min-h-[60px] flex-wrap items-center gap-3 py-2.5">
              <UserRound className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="ds-label">Technician</p>
                <p className="font-semibold">{job.assignedTechName || "Unassigned"}</p>
              </div>
              {isOffice && active ? <ChangeTechnician jobId={job.id} currentTechId={job.assignedTechId} technicians={technicians.map((t) => ({ id: t.id, fullName: t.fullName }))} /> : null}
            </li>
            <li className="py-2.5">
              <div className="flex min-h-[40px] items-center gap-3">
                <CalendarClock className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="ds-label">Time</p>
                  <p className="font-semibold">
                    {slot
                      ? `${new Date(`${slot.date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })} · ${displayTime(slot.start)}–${displayTime(slot.end)}`
                      : job.scheduledWindow || "Not scheduled"}
                  </p>
                </div>
              </div>
              {isOffice && active ? (
                <details className="mt-1">
                  <summary className="ds-link ml-8 cursor-pointer list-none">Reschedule</summary>
                  {/* rescheduleJobAction keeps the current technician (hidden field) and the job's status. */}
                  <form data-no-draft action={rescheduleJobAction} className="mt-1 grid grid-cols-2 gap-2">
                    <input type="hidden" name="jobId" value={job.id} />
                    <input type="hidden" name="assignedTechId" value={job.assignedTechId ?? ""} />
                    <label className="ds-field-label col-span-2">
                      Date
                      <input required type="date" name="date" defaultValue={slot?.date ?? ctToday()} className={fieldClass} />
                    </label>
                    <label className="ds-field-label">
                      Start
                      <select name="start" defaultValue={slot?.start ?? "09:00"} className={fieldClass}>
                        {TIMES.map((t) => <option key={t} value={t}>{displayTime(t)}</option>)}
                      </select>
                    </label>
                    <label className="ds-field-label">
                      End
                      <select name="end" defaultValue={slot?.end ?? "11:00"} className={fieldClass}>
                        {TIMES.map((t) => <option key={t} value={t}>{displayTime(t)}</option>)}
                      </select>
                    </label>
                    <button type="submit" className="ds-btn ds-btn-primary col-span-2">Save time</button>
                  </form>
                </details>
              ) : null}
            </li>
          </ul>
        </section>

        <section className="ds-card ds-card-pad">
          <div className="ds-section-head"><h2 className="ds-title">Parts</h2></div>
          <JobPartsCard jobId={job.id} parts={job.parts} catalog={partsCatalog} canEdit={canEditParts && (active || (profile.role === "manager" && billingOpen))} canAddCustom={profile.role === "manager"} partsProHref={partsPro} />
          {canEditInvoice && invoice ? <Link href={`/invoices?focus=${invoice.id}&edit=1`} className="ds-btn ds-btn-primary mt-3 w-full"><ReceiptText className="h-4 w-4" aria-hidden="true" />Put parts on {invoice.invoiceNumber} &amp; set down payment</Link> : null}
        </section>

        <section className="ds-card ds-card-pad">
          <div className="ds-section-head"><h2 className="ds-title">Time</h2></div>
          <JobTimeCard jobId={job.id} laborHours={job.laborHours} driveHours={job.driveHours} canEdit={(isField || isOffice) && billingOpen} />
          {profile.id === "8c81f12a-ad86-4ceb-bca1-3924be1cbfec" && invoice && invoiceIssued && invoice.status === "approved" ? <Link href={`/payroll?invoice=${invoice.id}`} className="ds-btn mt-3 w-full">Tech pay</Link> : null}
        </section>

        <section className="ds-card ds-card-pad">
          <div className="ds-section-head"><h2 className="ds-title">Before & after photos</h2></div>
          <MediaAccordion jobId={job.id} beforePhotos={job.beforePhotos} afterPhotos={job.afterPhotos} readOnly={!canEditParts || !active} />
        </section>

        <section className="ds-card ds-card-pad">
          <div className="ds-section-head"><h2 className="ds-title">Job notes</h2></div>
          <TechNotes job={fieldJob} canEdit={isField && active} />
        </section>

        {isField || (isOffice && active) ? (
          <section className="ds-card ds-card-pad">
            <div className="ds-section-head"><h2 className="ds-title">Quote / invoice</h2></div>
          <div className="grid grid-cols-2 gap-2.5">
            {isField && !invoice && billingOpen ? (
              <Link href={invoiceHref} className="ds-btn ds-btn-primary col-span-2">
                <ReceiptText className="h-4 w-4" aria-hidden="true" />
                Create invoice
              </Link>
            ) : null}
            {isField && invoice?.status === "approved" && !invoiceIssued ? (
              <form data-no-draft action={issueInvoiceForCompletedWorkAction} className="col-span-2">
                <input type="hidden" name="jobId" value={job.id} />
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <button type="submit" className="ds-btn ds-btn-primary w-full">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  Convert quote to invoice
                </button>
              </form>
            ) : null}
            {isField ? (
              <Link href={quoteHref} className={`ds-btn ${isOffice && active ? "" : "col-span-2"}`}>
                <FileText className="h-4 w-4" aria-hidden="true" />
                {invoice ? (invoiceIssued ? "Open invoice" : "View / edit quote") : "Create quote"}
              </Link>
            ) : null}
            {isOffice && active ? (
              <div className={isField ? "" : "col-span-2"}>
                <CloseCallButton jobId={job.id} />
              </div>
            ) : null}
          </div>
          </section>
        ) : null}
      </div>

      <details className="group mt-4">
        <summary className="ds-btn w-full cursor-pointer list-none">
          Billing & history
          <ChevronDown className="h-5 w-5 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-4 space-y-4">
          <SectionCard title="Estimate & billing">
            {!invoice ? <p className="ds-muted text-sm">{nextAction}</p> : invoice.status === "awaiting_approval" ? <a href={`/portal/${invoice.portalToken}`} target="_blank" rel="noreferrer" className="ds-btn w-full"><FileText className="h-4 w-4" />Customer approval link</a> : !invoiceIssued ? <div className="space-y-4">
              <span className="ds-badge ds-badge-green"><BadgeCheck className="h-4 w-4" />Estimate approved</span>
              {downPaymentBlocksWork(invoice) ? <div role="alert" className="rounded-xl border border-[var(--cp-warning)] p-4"><div className="flex items-center gap-2 font-semibold text-[var(--cp-warning)]"><CreditCard className="h-4 w-4" />Waiting on {downPaymentLabel(invoice, totals?.total)} down payment</div><p className="mt-1 text-sm text-[var(--cp-text)]">Hold parts and scheduling until paid. Record offline payments in Payments to unlock.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><a href={`/portal/${invoice.portalToken}`} target="_blank" rel="noreferrer" className="ds-btn"><FileText className="h-4 w-4" />Customer pay link</a>{isOffice ? <Link href={`/payments?tab=down&invoice=${encodeURIComponent(invoice.id)}`} className="ds-btn ds-btn-primary"><ReceiptText className="h-4 w-4" />Record down payment</Link> : null}</div></div> : <>
              <form data-no-draft action={startApprovedWorkAction}><input type="hidden" name="jobId" value={job.id} /><input type="hidden" name="invoiceId" value={invoice.id} /><button type="submit" className="ds-btn ds-btn-primary ds-btn-lg w-full"><Play className="h-4 w-4" />Work now / continue</button></form>
              {isOffice ? <details open={stage === "approved_needs_action"} className="rounded-xl border border-[var(--ds-line)] p-4"><summary className="cursor-pointer font-semibold">Schedule return visit</summary><form data-no-draft action={scheduleReturnVisitAction} className="mt-4 grid gap-3 sm:grid-cols-2"><input type="hidden" name="jobId" value={job.id} /><input type="hidden" name="invoiceId" value={invoice.id} /><label className="ds-field-label">Date<input required type="date" name="date" defaultValue={ctToday()} className={fieldClass} /></label><label className="ds-field-label">Technician<select name="technicianId" defaultValue={job.assignedTechId ?? ""} className={fieldClass}><option value="">Keep current</option>{technicians.map((tech) => <option key={tech.id} value={tech.id}>{tech.fullName}</option>)}</select></label><label className="ds-field-label">Start<input required type="time" name="start" defaultValue="09:00" className={fieldClass} /></label><label className="ds-field-label">End<input required type="time" name="end" defaultValue="11:00" className={fieldClass} /></label><button type="submit" className="ds-btn ds-btn-primary sm:col-span-2"><CalendarClock className="h-4 w-4" />Save return visit</button></form></details> : null}
              </>}
            </div> : !paid ? <div className="space-y-3"><span className="ds-badge ds-badge-amber">Payment due</span><a href={`/portal/${invoice.portalToken}`} target="_blank" rel="noreferrer" className="ds-btn ds-btn-primary w-full"><CreditCard className="h-4 w-4" />Customer payment page</a><Link href="/payments" className="ds-btn w-full"><ReceiptText className="h-4 w-4" />Payment center</Link></div> : <div className="text-center"><p className="text-lg font-semibold text-[var(--cp-success)]">Paid and complete</p><a href={`/portal/${invoice.portalToken}/receipt`} target="_blank" rel="noreferrer" className="ds-btn mt-3"><ReceiptText className="h-4 w-4" />Receipt</a></div>}
            {invoice ? <p className="ds-muted mt-3 text-sm">{invoice.invoiceNumber} · {money(totals?.total ?? 0)} · {stageLabel(stage)}</p> : null}
          </SectionCard>
          <SectionCard title="Service details">
            <div className="space-y-3 text-sm leading-6">
              <p><span className="ds-muted">Complaint:</span> <span>{job.scope || "Not entered"}</span></p>
              <p><span className="ds-muted">Labor:</span> <span>{job.laborHours} hr</span> <span className="ds-muted ml-3">Drive:</span> <span>{job.driveHours} hr</span></p>
              {invoice ? <details className="rounded-xl border border-[var(--ds-line)] p-4"><summary className="cursor-pointer font-semibold">Approved scope & pricing</summary><div className="ds-list mt-3">{invoice.lineItems.map((item) => <div key={item.id} className="ds-row !items-start justify-between"><div><p>{item.label}</p>{item.description ? <p className="ds-muted text-xs">{item.description}</p> : null}</div><p className="shrink-0 font-semibold">{money(item.amount)}</p></div>)}</div></details> : null}
              <details open className="rounded-xl border border-[var(--ds-line)] p-4"><summary className="cursor-pointer font-semibold">History</summary><div className="mt-4 space-y-3">{events.length === 0 ? <p className="ds-muted">No history yet</p> : events.map((event) => <div key={event.id} className="border-l-2 border-[var(--ds-line-strong)] pl-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{stageLabel(event.stage)}</p><p className="ds-muted text-xs">{when(event.createdAt)}</p></div><p className="ds-muted text-xs leading-5">{event.message}</p></div>)}</div></details>
              <Link href={`/jobs/${job.id}/diagnostics`} className="ds-link">Field diagnostics</Link>
            </div>
          </SectionCard>
        </div>
      </details>
    </AppShell>
  );
}
