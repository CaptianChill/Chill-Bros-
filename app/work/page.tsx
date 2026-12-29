import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ChevronRight, Plus } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { JobStatusChip } from "@/components/job-status-chip";
import { getInvoiceCenterData, type InvoiceCenterRow } from "@/lib/chillbros/billing-queries";
import { getFieldNoteInboxCounts } from "@/lib/chillbros/field-notes-queries";
import { getDispatchJobs } from "@/lib/chillbros/operations-queries";
import { displayTime, parseWindow } from "@/lib/chillbros/schedule-window";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ saved?: string; warning?: string }> };

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const CLOSED_STATUSES = ["paid", "completed", "cancelled"];

function when(scheduledWindow: string | null) {
  const slot = parseWindow(scheduledWindow);
  if (!slot) return "No time set";
  const day = new Date(`${slot.date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  return `${day} · ${displayTime(slot.start)}`;
}

function Section({ id, title, count, empty, children }: { id: string; title: string; count: number; empty: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="ds-card ds-card-pad scroll-mt-4">
      <div className="ds-section-head">
        <h2 id={id} className="ds-title">{title}</h2>
        <span className="ds-badge ds-badge-blue">{count}</span>
      </div>
      {count === 0 ? <p className="ds-empty">{empty}</p> : <div className="ds-list">{children}</div>}
    </section>
  );
}

function Row({ href, title, detail, note, right, highlight = false }: { href: string; title: string; detail: string; note?: string; right: React.ReactNode; highlight?: boolean }) {
  return (
    <Link href={href} className={`ds-row ${highlight ? "bg-[var(--cp-raised)]" : ""}`}>
      <span className="ds-row-main">
        <span className="ds-row-title block">{title}</span>
        <span className="ds-row-sub block">{detail}</span>
        {note ? <span className="ds-row-sub block">{note}</span> : null}
      </span>
      {right}
      <ChevronRight className="ds-muted h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

const amount = (row: InvoiceCenterRow) => <span className="shrink-0 font-bold tabular-nums">{money.format(row.total)}</span>;

// Everything not finished yet, in one place: saved calls, quotes and invoices.
export default async function OpenWorkPage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile) redirect("/sign-in");
  if (profile.role === "technician") redirect("/technician");
  if (!["manager", "office"].includes(profile.role)) redirect("/");

  const [{ saved, warning }, jobs, invoiceCenter, fieldNotes] = await Promise.all([
    searchParams,
    getDispatchJobs(250),
    getInvoiceCenterData().catch(() => ({ rows: [] as InvoiceCenterRow[] })),
    // Owner reviews tech Field Notes; they show up here instead of a separate menu item.
    profile.role === "manager" ? getFieldNoteInboxCounts().catch(() => null) : Promise.resolve(null),
  ]);
  const fieldNotesWaiting = fieldNotes ? fieldNotes.new + fieldNotes.needsReview : 0;
  const rows = invoiceCenter.rows.filter((row) => row.status !== "void" && row.paymentStatus !== "paid");
  const jobsWithDocument = new Set(invoiceCenter.rows.filter((row) => row.status !== "void").map((row) => row.jobId));

  // Open calls with no quote or invoice yet.
  const calls = jobs.filter((job) => !CLOSED_STATUSES.includes(job.status) && !jobsWithDocument.has(job.id));
  // Quotes: sent and waiting on the customer.
  const quotes = rows.filter((row) => !row.issuedAt && row.status !== "approved");
  // Invoices: approved work not invoiced yet, then issued and unpaid.
  const toInvoice = rows.filter((row) => !row.issuedAt && row.status === "approved");
  const unpaid = rows.filter((row) => row.issuedAt).sort((a, b) => b.daysOverdue - a.daysOverdue);
  const savedJob = saved ? jobs.find((job) => job.id === saved) : undefined;

  const pipeline = [
    { href: "#open-calls", label: "Calls", value: calls.length, color: "var(--cp-action)" },
    { href: "#open-quotes", label: "Quotes", value: quotes.length, color: "#c4a6ff" },
    { href: "#open-invoices", label: "Invoices", value: toInvoice.length + unpaid.length, color: "var(--cp-warning)" },
  ];

  return (
    <AppShell title="Work">
      <div className="space-y-4">
        {savedJob ? (
          <p role="status" className="ds-card ds-card-pad flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--cp-success)]" aria-hidden="true" />
            Saved: {savedJob.customerName}
          </p>
        ) : null}
        {savedJob && warning ? <p role="alert" className="ds-card ds-card-pad text-sm font-semibold">{warning}</p> : null}

        <Link href="/jobs/new" className="ds-btn ds-btn-primary ds-btn-lg w-full">
          <Plus className="h-6 w-6" aria-hidden="true" />
          New call
        </Link>

        {fieldNotesWaiting > 0 ? (
          <Link href="/owner/field-notes" className="ds-card ds-card-pad flex items-center justify-between gap-3 font-semibold">
            <span>Field notes to review</span>
            <span className="ds-badge ds-badge-amber">{fieldNotesWaiting}</span>
          </Link>
        ) : null}

        <nav aria-label="Work pipeline" className="ds-pipeline">
          {pipeline.map((step) => (
            <a key={step.label} href={step.href} className="ds-step" style={{ "--ds-step": step.color } as CSSProperties}>
              <span className="ds-step-value block">{step.value}</span>
              <span className="ds-label block">{step.label}</span>
            </a>
          ))}
        </nav>

        <Section id="open-calls" title="Service calls" count={calls.length} empty="No open calls">
          {calls.map((job) => (
            <Row key={job.id} href={`/jobs/${job.id}`} highlight={job.id === saved} title={job.customerName} detail={`${when(job.scheduledWindow)} · ${job.assignedTechName ?? "Unassigned"}`} note={job.scope?.trim() || "No complaint"} right={<JobStatusChip status={job.status} assigned={Boolean(job.assignedTechId)} />} />
          ))}
        </Section>

        <Section id="open-quotes" title="Quotes" count={quotes.length} empty="No quotes waiting">
          {quotes.map((row) => (
            <Row key={row.id} href={row.jobId ? `/jobs/${row.jobId}/quote` : `/invoices?focus=${row.id}`} title={row.customerName} detail={`${row.invoiceNumber} · ${row.status === "draft" ? "Draft" : "Waiting on customer"}`} right={amount(row)} />
          ))}
        </Section>

        <Section id="open-invoices" title="Invoices" count={toInvoice.length + unpaid.length} empty="Nothing to collect">
          {toInvoice.map((row) => (
            <Row key={row.id} href={row.jobId ? `/jobs/${row.jobId}` : `/invoices?focus=${row.id}`} title={row.customerName} detail={`${row.invoiceNumber} · Approved, not invoiced`} right={amount(row)} />
          ))}
          {unpaid.map((row) => (
            <Row key={row.id} href={`/invoices?focus=${row.id}`} title={row.customerName} detail={`${row.invoiceNumber} · ${row.daysOverdue > 0 ? `${row.daysOverdue} days overdue` : "Unpaid"}`} right={amount(row)} />
          ))}
        </Section>
      </div>
    </AppShell>
  );
}
