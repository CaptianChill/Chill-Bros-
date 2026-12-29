import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Banknote, CalendarDays, Plus, Route, UsersRound } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { LiveOfficeRefresh } from "@/components/live-office-refresh";
import { OfficeDocumentActions } from "@/components/office-document-actions";
import { getInvoiceCenterData } from "@/lib/chillbros/billing-queries";
import { getActiveTechnicians, getDispatchJobs } from "@/lib/chillbros/operations-queries";
import { getCustomers, getRevenueRadarPulse, getTopRevenueRadarProspects } from "@/lib/chillbros/queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { createServiceRoleClient } from "@/lib/supabase/service-client";

export const dynamic = "force-dynamic";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

type OfficeInvoice = {
  id: string;
  invoiceNumber: string;
  portalToken: string;
  status: "awaiting_approval" | "approved";
  paymentStatus: "unpaid" | "pending_manual_review" | "paid";
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  updatedAt: string;
};

async function getOfficeInvoices(): Promise<OfficeInvoice[]> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("chillbros_invoices")
    .select("id, invoice_number, portal_token, status, payment_status, updated_at, customer:chillbros_customers(name,email,phone)")
    .in("status", ["awaiting_approval", "approved"])
    .is("revoked_at", null)
    .order("updated_at", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return data.map((row) => {
    const customer = Array.isArray(row.customer) ? row.customer[0] : row.customer;
    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      portalToken: row.portal_token,
      status: row.status as OfficeInvoice["status"],
      paymentStatus: row.payment_status as OfficeInvoice["paymentStatus"],
      customerName: customer?.name ?? "Unknown customer",
      customerEmail: customer?.email ?? null,
      customerPhone: customer?.phone ?? null,
      updatedAt: row.updated_at,
    };
  });
}

function centralTime(value: string) {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Chicago",
  });
}

function invoiceCard(invoice: OfficeInvoice) {
  const done = invoice.paymentStatus === "paid" || invoice.status === "approved";
  return (
    <div key={invoice.id} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{invoice.customerName}</p>
          <p className="ds-muted truncate text-xs">{invoice.invoiceNumber} · {centralTime(invoice.updatedAt)}</p>
        </div>
        <span className={`ds-badge ${done ? "ds-badge-green" : "ds-badge-amber"}`}>
          {invoice.paymentStatus === "paid" ? "Paid" : invoice.status === "approved" ? "Approved" : "Awaiting approval"}
        </span>
      </div>
      <div className="mt-2">
        <OfficeDocumentActions
          portalToken={invoice.portalToken}
          invoiceNumber={invoice.invoiceNumber}
          customerEmail={invoice.customerEmail}
          customerPhone={invoice.customerPhone}
        />
      </div>
    </div>
  );
}

export default async function OfficePage() {
  const profile = await getCurrentStaffProfile();
  if (!profile || !["manager", "office"].includes(profile.role)) redirect("/");

  const salespersonScope = profile.role === "office" ? profile.id : undefined;
  const [jobs, customers, technicians, invoices, invoiceCenter, revenueRadarPulse, topLeads] = await Promise.all([
    getDispatchJobs(100),
    getCustomers(),
    getActiveTechnicians(),
    getOfficeInvoices(),
    getInvoiceCenterData().catch(() => ({ rows: [], metrics: { outstandingValue: 0, dueToday: 0, overdueValue: 0, collectedThisMonth: 0, pendingApproval: 0, averageDaysToPay: 0 } })),
    getRevenueRadarPulse(salespersonScope).catch(() => ({ newLeads: 0, highPriorityLeads: 0 })),
    getTopRevenueRadarProspects(3, salespersonScope).catch(() => []),
  ]);
  const { metrics: billingMetrics } = invoiceCenter;

  const openJobs = jobs.filter((job) => ["scheduled", "in_progress"].includes(job.status));
  const unassignedJobs = openJobs.filter((job) => !job.assignedTechId);
  const inProgressJobs = openJobs.filter((job) => job.status === "in_progress");
  const awaitingApproval = invoices.filter((invoice) => invoice.status === "awaiting_approval").length;
  const approvedUnpaid = invoices.filter((invoice) => invoice.status === "approved" && invoice.paymentStatus !== "paid").length;
  const visibleInvoices = invoices.slice(0, 5);
  const extraInvoices = invoices.slice(5);

  const officeQueue = awaitingApproval + unassignedJobs.length;
  const pipeline = [
    { label: "Unassigned", value: unassignedJobs.length, href: "/dispatch", color: "var(--cp-warning)" },
    { label: "Open calls", value: openJobs.length, href: "/dispatch", color: "var(--cp-action)" },
    { label: "In progress", value: inProgressJobs.length, href: "/dispatch", color: "var(--cp-success)" },
    { label: "Awaiting approval", value: awaitingApproval, href: "/invoices", color: "#c4a6ff" },
    { label: "Approved / unpaid", value: approvedUnpaid, href: "/payments", color: "var(--cp-danger)" },
  ];
  const stats = [
    { label: "Outstanding", value: money.format(billingMetrics.outstandingValue), href: "/invoices" },
    { label: "Overdue", value: money.format(billingMetrics.overdueValue), href: "/invoices" },
    { label: "Collected this month", value: money.format(billingMetrics.collectedThisMonth), href: "/payments" },
    { label: "New leads", value: revenueRadarPulse.newLeads, href: "/revenue-radar" },
    { label: "Hot leads (65+)", value: revenueRadarPulse.highPriorityLeads, href: "/revenue-radar" },
  ];
  const links = [
    { href: "/schedule", label: "Schedule", icon: CalendarDays, note: "" },
    { href: "/dispatch", label: "Dispatch", icon: Route, note: `${openJobs.length} open` },
    { href: "/customers", label: "Customers", icon: UsersRound, note: String(customers.length) },
    { href: "/invoices", label: "Quotes & invoices", icon: Banknote, note: "" },
  ];

  return (
    <AppShell title="Office">
      <LiveOfficeRefresh />
      <div className="space-y-4">
        <Link href="/jobs/new" className="ds-btn ds-btn-primary ds-btn-lg w-full">
          <Plus className="h-6 w-6" aria-hidden="true" />
          New call
        </Link>

        <section id="office-queue" aria-labelledby="office-queue-title" className="scroll-mt-4">
          <div className="ds-section-head">
            <h2 id="office-queue-title" className="ds-title">Today</h2>
            <span className={`ds-badge ${officeQueue > 0 ? "ds-badge-amber" : "ds-badge-green"}`}>{officeQueue} to do</span>
          </div>
          <div className="ds-pipeline">
            {pipeline.map((step) => (
              <Link key={step.label} href={step.href} className="ds-step" style={{ "--ds-step": step.color } as CSSProperties}>
                <span className="ds-step-value block">{step.value}</span>
                <span className="ds-label block">{step.label}</span>
              </Link>
            ))}
          </div>
        </section>

        <nav aria-label="Office tools" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {links.map(({ href, label, icon: Icon, note }) => (
            <Link key={href} href={href} className="ds-btn ds-btn-lg">
              <Icon className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
              {label}
              {note ? <span className="ds-muted text-xs">{note}</span> : null}
            </Link>
          ))}
        </nav>
        <p className="ds-muted text-sm">{technicians.length} active technician{technicians.length === 1 ? "" : "s"}</p>

        <section className="ds-card ds-card-pad" aria-labelledby="documents-title">
          <div className="ds-section-head">
            <h2 id="documents-title" className="ds-title">Quotes & invoices</h2>
            <Link href="/invoices" className="ds-link">All</Link>
          </div>
          {invoices.length === 0 ? (
            <p className="ds-empty">Nothing active</p>
          ) : (
            <div className="space-y-2">
              {visibleInvoices.map(invoiceCard)}
              {extraInvoices.length > 0 ? (
                <details>
                  <summary className="ds-btn w-full cursor-pointer list-none">
                    {extraInvoices.length} more
                  </summary>
                  <div className="mt-2 space-y-2">{extraInvoices.map(invoiceCard)}</div>
                </details>
              ) : null}
            </div>
          )}
        </section>

        <div className="ds-stat-grid">
          {stats.map((stat) => (
            <Link key={stat.label} href={stat.href} className="ds-card ds-stat">
              <p className="ds-label">{stat.label}</p>
              <p className="ds-stat-value">{stat.value}</p>
            </Link>
          ))}
        </div>

        {topLeads.length > 0 ? (
          <section className="ds-card ds-card-pad" aria-labelledby="leads-title">
            <div className="ds-section-head">
              <h2 id="leads-title" className="ds-title">Hot leads</h2>
              <Link href="/revenue-radar" className="ds-link">All</Link>
            </div>
            <div className="ds-list">
              {topLeads.map((lead) => (
                <Link key={lead.id} href={`/revenue-radar/${lead.id}`} className="ds-row">
                  <span className="ds-row-main">
                    <span className="ds-row-title block">{lead.businessName}</span>
                    <span className="ds-row-sub block">{lead.category.replace(/_/g, " ")}{lead.city ? ` · ${lead.city}` : ""}</span>
                  </span>
                  <span className="ds-badge ds-badge-amber">{Math.round(lead.score)}%</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
