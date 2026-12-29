import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, BellRing, Briefcase, CalendarDays, CheckCircle2, ChevronRight, ClipboardList, CreditCard, FilePlus, FileText, Package, PackageCheck, PhoneCall, Plus, X } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { EN_ROUTE_STATUSES, JobStatusChip, ON_SITE_STATUSES } from "@/components/job-status-chip";
import { getInvoiceCenterData } from "@/lib/chillbros/billing-queries";
import { getDispatchJobs } from "@/lib/chillbros/operations-queries";
import { getCalendarJobs } from "@/lib/chillbros/schedule-queries";
import { ctToday, displayTime, parseWindow } from "@/lib/chillbros/schedule-window";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { createServiceRoleClient } from "@/lib/supabase/service-client";
import { clearAllOwnerPaymentNotificationsAction, clearOwnerPaymentNotificationAction } from "@/app/owner-home-actions";

export const dynamic = "force-dynamic";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const CLOSED_STATUSES = ["paid", "completed", "cancelled"];

function attentionMeta(stage: string, status: string) {
  const blue = "text-[var(--cp-accent)]";
  const amber = "text-[var(--cp-warning)]";
  if (stage === "approved_needs_action" || stage === "approved") return { priority: 1, label: "Approved · pick next step", tone: "text-[var(--cp-success)]", icon: CheckCircle2 };
  if (stage === "payment_method_selected") return { priority: 2, label: "Verify manual payment", tone: amber, icon: CreditCard };
  if (stage === "invoice_issued") return { priority: 3, label: "Awaiting payment", tone: blue, icon: CreditCard };
  if (stage === "estimate_published" || stage === "awaiting_approval") return { priority: 4, label: "Awaiting approval", tone: blue, icon: ClipboardList };
  if (stage === "return_scheduled") return { priority: 5, label: "Return visit scheduled", tone: blue, icon: CalendarDays };
  if (stage === "approved_work_now") return { priority: 6, label: "Work in progress", tone: blue, icon: ClipboardList };
  if (status === "completed" && stage === "completed") return { priority: 7, label: "Review billing", tone: amber, icon: AlertCircle };
  return null;
}

function Stat({ href, label, value, hint }: { href: string; label: string; value: string; hint: string }) {
  return (
    <Link href={href} className="ds-card ds-stat">
      <p className="ds-label">{label}</p>
      <p className="ds-stat-value">{value}</p>
      <p className="ds-stat-hint">{hint}</p>
    </Link>
  );
}

export default async function HomePage() {
  const profile = await getCurrentStaffProfile();
  if (!profile) redirect("/sign-in");
  if (profile.role === "technician") redirect("/technician");
  if (profile.role === "office") redirect("/office");
  if (profile.role === "salesperson") redirect("/revenue-radar");
  // Same owner check as /owner and /owner/lead-business.
  const isOwner = profile.email.trim().toLowerCase() === "chillprostx@gmail.com";

  const [jobs, lifecycleJobs, invoiceCenter] = await Promise.all([
    getCalendarJobs(),
    getDispatchJobs(150),
    getInvoiceCenterData().catch(() => ({ rows: [], metrics: { outstandingValue: 0, dueToday: 0, overdueValue: 0, collectedThisMonth: 0, pendingApproval: 0, averageDaysToPay: 0 } })),
  ]);
  const { metrics: billingMetrics, rows: invoiceRows } = invoiceCenter;

  const today = ctToday();
  const todaySchedule = jobs
    .map((job) => ({ job, slot: parseWindow(job.scheduledWindow) }))
    .filter((entry) => entry.slot?.date === today)
    .sort((a, b) => (a.slot?.start ?? "").localeCompare(b.slot?.start ?? ""));
  const inProgressToday = todaySchedule.filter(({ job }) => ON_SITE_STATUSES.includes(job.status) || EN_ROUTE_STATUSES.includes(job.status)).length;
  // Same rule as the Dispatch board: any open job with no technician.
  const unassignedCount = lifecycleJobs.filter((job) => !CLOSED_STATUSES.includes(job.status) && !job.assignedTechId).length;
  const overdueCount = invoiceRows.filter((row) => row.daysOverdue > 0).length;

  const invoiceByJob = new Map(invoiceRows.filter((row) => row.jobId && !row.convertedInvoiceId).map((row) => [row.jobId as string, row]));
  const approvedQuoteQueue = lifecycleJobs
    .map((job) => ({ job, invoice: invoiceByJob.get(job.id) }))
    .filter((entry) => {
      if (!entry.invoice || entry.invoice.status !== "approved" || entry.invoice.issuedAt) return false;
      return entry.job.status === "parts_required"
        || entry.job.status === "return_visit_needed"
        || entry.job.workflowStage === "approved_needs_action"
        || String(entry.job.scheduledWindow ?? "").toLowerCase().includes("needs scheduling");
    })
    .sort((a, b) => new Date(b.invoice!.updatedAt).getTime() - new Date(a.invoice!.updatedAt).getTime())
    .slice(0, 8);

  const waitingForPayment = invoiceRows
    .filter((row) => row.status === "approved" && Boolean(row.issuedAt) && row.paymentStatus !== "paid")
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 8);

  const paidRows = invoiceRows
    .filter((row) => row.paymentStatus === "paid" && row.paidAt)
    .sort((a, b) => new Date(b.paidAt!).getTime() - new Date(a.paidAt!).getTime())
    .slice(0, 50);
  const paidIds = paidRows.map((row) => row.id);
  const supabase = createServiceRoleClient();
  const { data: clearedPaymentEvents } = paidIds.length
    ? await supabase
        .from("chillbros_workflow_events")
        .select("invoice_id,created_at")
        .in("invoice_id", paidIds)
        .eq("stage", "owner_payment_notification_cleared")
        .order("created_at", { ascending: false })
    : { data: [] as { invoice_id: string | null; created_at: string }[] };
  const latestClearByInvoice = new Map<string, string>();
  for (const event of clearedPaymentEvents ?? []) {
    if (event.invoice_id && !latestClearByInvoice.has(event.invoice_id)) latestClearByInvoice.set(event.invoice_id, event.created_at);
  }
  const paidNotifications = paidRows.filter((row) => {
    const clearedAt = latestClearByInvoice.get(row.id);
    return !clearedAt || new Date(clearedAt).getTime() < new Date(row.paidAt!).getTime();
  }).slice(0, 8);

  const attention = lifecycleJobs
    .map((job) => ({ job, meta: attentionMeta(job.workflowStage, job.status) }))
    .filter((entry): entry is { job: (typeof lifecycleJobs)[number]; meta: NonNullable<ReturnType<typeof attentionMeta>> } => Boolean(entry.meta))
    .sort((a, b) => a.meta.priority - b.meta.priority)
    .slice(0, 12);

  // Pipeline strip: the same jobs and invoices, counted by where each one stands.
  const openAssigned = lifecycleJobs.filter((job) => !CLOSED_STATUSES.includes(job.status) && job.assignedTechId);
  const countIn = (statuses: readonly string[]) => openAssigned.filter((job) => statuses.includes(job.status)).length;
  const unpaidCount = invoiceRows.filter((row) => row.status === "approved" && Boolean(row.issuedAt) && row.paymentStatus !== "paid").length;
  const pipeline = [
    { label: "Unassigned", value: unassignedCount, href: "/dispatch", color: "var(--cp-warning)" },
    { label: "Scheduled", value: countIn(["new", "needs_scheduling", "scheduled"]), href: "/schedule", color: "var(--cp-action)" },
    { label: "In field", value: countIn([...EN_ROUTE_STATUSES, ...ON_SITE_STATUSES]), href: "/dispatch", color: "var(--cp-success)" },
    { label: "Waiting", value: countIn(["awaiting_approval", "approved", "parts_required", "return_visit_needed"]), href: "/work", color: "#c4a6ff" },
    { label: "To invoice", value: countIn(["work_complete", "ready_to_invoice"]), href: "/work", color: "var(--cp-accent)" },
    { label: "Unpaid", value: unpaidCount, href: "/invoices", color: "var(--cp-danger)" },
  ];

  return (
    <AppShell title="Home" notificationCount={attention.length + approvedQuoteQueue.length + paidNotifications.length}>
      <div className="space-y-4">
        <Link href="/jobs/new" className="ds-btn ds-btn-primary ds-btn-lg w-full">
          <Plus className="h-6 w-6" aria-hidden="true" />
          New call
        </Link>

        <nav aria-label="Job pipeline" className="ds-pipeline">
          {pipeline.map((step) => (
            <Link key={step.label} href={step.href} className="ds-step" style={{ "--ds-step": step.color } as CSSProperties}>
              <span className="ds-step-value block">{step.value}</span>
              <span className="ds-label block">{step.label}</span>
            </Link>
          ))}
        </nav>

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <section className="ds-card ds-card-pad" aria-labelledby="todays-schedule">
            <div className="ds-section-head">
              <h2 id="todays-schedule" className="ds-title">Today · {todaySchedule.length}</h2>
              <span className="flex gap-4">
                <Link href="/technician" className="ds-link">{inProgressToday} in progress</Link>
                <Link href="/schedule" className="ds-link">Schedule<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>
              </span>
            </div>
            {todaySchedule.length === 0 ? (
              <p className="ds-empty">Nothing scheduled</p>
            ) : (
              <div className="ds-list">
                {todaySchedule.map(({ job, slot }) => (
                  <Link key={job.id} href={`/jobs/${job.id}`} className="ds-row">
                    <span className="w-[68px] shrink-0 text-sm font-bold tabular-nums text-[var(--cp-accent)]">{displayTime(slot!.start)}</span>
                    <span aria-hidden="true" className="w-[3px] shrink-0 self-stretch rounded-full bg-[var(--ds-line-strong)]" />
                    <span className="ds-row-main">
                      <span className="ds-row-title block">{job.customerName}</span>
                      <span className="ds-row-sub block">{job.scope?.trim() || "No complaint"}</span>
                    </span>
                    <JobStatusChip status={job.status} assigned={Boolean(job.assignedTechId)} />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section id="needs-attention" className="ds-card ds-card-pad scroll-mt-4" aria-labelledby="needs-attention-title">
            <div className="ds-section-head">
              <h2 id="needs-attention-title" className="ds-title">Needs attention</h2>
              <span className={`ds-badge ${attention.length ? "ds-badge-amber" : "ds-badge-green"}`}>{attention.length}</span>
            </div>
            {attention.length === 0 ? (
              <p className="ds-empty">All clear</p>
            ) : (
              <div className="ds-list">
                {attention.map(({ job, meta }) => {
                  const Icon = meta.icon;
                  return (
                    <Link key={job.id} href={`/jobs/${job.id}`} className="ds-row">
                      <Icon className={`h-5 w-5 shrink-0 ${meta.tone}`} aria-hidden="true" />
                      <span className="ds-row-main">
                        <span className="ds-row-title block">{job.customerName}</span>
                        <span className={`block text-[13px] font-semibold ${meta.tone}`}>{meta.label}</span>
                        <span className="ds-row-sub block">{job.location || "No location"} · {job.assignedTechName || "Unassigned"}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 ds-muted" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="ds-stat-grid">
          <Stat href="/invoices" label="Collected" value={money.format(billingMetrics.collectedThisMonth)} hint="This month" />
          <Stat href="/invoices?status=overdue" label="Overdue" value={money.format(billingMetrics.overdueValue)} hint={`${overdueCount} invoice${overdueCount === 1 ? "" : "s"}`} />
          <Stat href="/technician" label="Jobs today" value={String(todaySchedule.length)} hint={`${inProgressToday} in progress`} />
          <Stat href="/dispatch" label="Unassigned" value={String(unassignedCount)} hint={unassignedCount > 0 ? "Assign now" : "All assigned"} />
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Link href="/invoices/new?type=quote" className="ds-btn">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            New quote
          </Link>
          <Link href="/invoices/new?type=invoice" className="ds-btn">
            <FilePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            New invoice
          </Link>
          <Link href="/agreements" className="ds-btn">
            <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
            Package deal
          </Link>
          {/* Owner shortcuts to the lead business (also in Sales > Lead Buyers and Owner Access). */}
          <Link href="/revenue-radar/buyers" className="ds-btn">
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            Lead Buyers
          </Link>
          {isOwner ? (
            <Link href="/owner/lead-business" className="ds-btn">
              <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
              Lead business
            </Link>
          ) : null}
        </div>

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <section className="ds-card ds-card-pad" aria-labelledby="owner-invoice-queue">
            <div className="ds-section-head">
              <h2 id="owner-invoice-queue" className="ds-title">Payments</h2>
              <div className="flex items-center gap-2">
                <span className="ds-badge ds-badge-amber">{waitingForPayment.length} waiting</span>
                {paidNotifications.length > 0 ? <span className="ds-badge ds-badge-green">{paidNotifications.length} paid</span> : null}
              </div>
            </div>

            {waitingForPayment.length === 0 && paidNotifications.length === 0 ? (
              <p className="ds-empty">Nothing to collect</p>
            ) : (
              <div className="space-y-4">
                {waitingForPayment.length > 0 ? (
                  <div>
                    <p className="ds-label">Waiting</p>
                    <div className="ds-list">
                      {waitingForPayment.map((invoice) => (
                        <Link key={invoice.id} href={`/invoices?focus=${invoice.id}`} className="ds-row">
                          <CreditCard className="h-5 w-5 shrink-0 text-[var(--cp-warning)]" aria-hidden="true" />
                          <span className="ds-row-main">
                            <span className="ds-row-title block">{invoice.customerName}</span>
                            <span className="ds-row-sub block">{invoice.invoiceNumber} · {invoice.daysOverdue > 0 ? `${invoice.daysOverdue} day${invoice.daysOverdue === 1 ? "" : "s"} overdue` : "Unpaid"}</span>
                          </span>
                          <span className="shrink-0 font-bold tabular-nums">{money.format(invoice.total)}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}

                {paidNotifications.length > 0 ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <p className="ds-label">Paid</p>
                      <form action={clearAllOwnerPaymentNotificationsAction}>
                        <button type="submit" className="ds-link">Clear all</button>
                      </form>
                    </div>
                    <ul className="ds-list">
                      {paidNotifications.map((invoice) => (
                        <li key={invoice.id} className="ds-row">
                          <BellRing className="h-5 w-5 shrink-0 text-[var(--cp-success)]" aria-hidden="true" />
                          <Link href={`/invoices?focus=${invoice.id}`} className="ds-row-main">
                            <span className="ds-row-title block">{invoice.customerName}</span>
                            <span className="ds-row-sub block">{invoice.invoiceNumber}</span>
                          </Link>
                          <span className="shrink-0 font-bold tabular-nums text-[var(--cp-success)]">{money.format(invoice.total)}</span>
                          <form action={clearOwnerPaymentNotificationAction}>
                            <input type="hidden" name="invoiceId" value={invoice.id} />
                            <button type="submit" title="Clear payment notification" aria-label={`Clear paid notification for ${invoice.invoiceNumber}`} className="flex h-11 w-11 items-center justify-center ds-muted rounded-lg">
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          <section className="ds-card ds-card-pad" aria-labelledby="approved-quote-queue">
            <div className="ds-section-head">
              <h2 id="approved-quote-queue" className="ds-title">Parts / return</h2>
              <span className="ds-badge ds-badge-blue">{approvedQuoteQueue.length}</span>
            </div>
            {approvedQuoteQueue.length === 0 ? (
              <p className="ds-empty">Nothing waiting</p>
            ) : (
              <div className="ds-list">
                {approvedQuoteQueue.map(({ job, invoice }) => {
                  const waitingParts = job.status === "parts_required";
                  const reason = waitingParts ? "Waiting for parts" : "Schedule return";
                  return (
                    <Link key={job.id} href={`/jobs/${job.id}`} className="ds-row">
                      <PackageCheck className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
                      <span className="ds-row-main">
                        <span className="ds-row-title block">{job.customerName}</span>
                        <span className="block text-[13px] font-semibold text-[var(--cp-accent)]">{reason}</span>
                        <span className="ds-row-sub block">{job.scope?.trim() || invoice?.equipment?.[0] || "Open job"}</span>
                      </span>
                      <span className="ds-badge ds-badge-gray">{invoice?.invoiceNumber}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
