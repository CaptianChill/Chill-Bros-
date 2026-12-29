import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { SectionCard } from "@/components/section-card";
import { getOperationsReport } from "@/lib/chillbros/report-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default async function ReportsPage() {
  const profile = await getCurrentStaffProfile();
  if (!profile || profile.role !== "manager") redirect("/");
  const report = await getOperationsReport();
  const metrics = [
    ["Paid revenue", money.format(report.invoices.paidRevenue), `${report.invoices.paid} paid invoices`],
    ["Outstanding", money.format(report.invoices.outstandingValue), `${report.invoices.outstanding} approved unpaid`],
    ["Completed jobs", String(report.jobs.completed), `${report.jobs.inProgress} currently in progress`],
    ["Field hours", (report.time.laborHours + report.time.driveHours).toFixed(1), `${report.time.laborHours.toFixed(1)} labor • ${report.time.driveHours.toFixed(1)} drive`],
    ["Inventory retail", money.format(report.inventory.retailValue), `${report.inventory.units} units on hand`],
    ["Low stock", String(report.inventory.lowStock), `${report.inventory.parts} catalog parts`],
  ];
  const accents = ["#34d38a", "#ffbe46", "#3894ff", "#7cc8ff", "#7f93ad", "#ff6060"];
  return (
    <AppShell title="Reports">
      <div className="space-y-5">
        <section aria-label="Key numbers" className="ds-stat-grid md:!grid-cols-3">{metrics.map(([label, value, detail], i) => <div key={label} className="ds-card ds-stat" style={{ borderTop: `3px solid ${accents[i]}` }}><p className="ds-label">{label}</p><p className="ds-stat-value break-words !text-2xl sm:!text-3xl">{value}</p><p className="ds-stat-hint">{detail}</p></div>)}</section>
        <div className="grid gap-5 xl:grid-cols-2">
          <SectionCard title="Service calls"><div className="grid grid-cols-2 gap-2">{[["Scheduled", report.jobs.scheduled],["In progress", report.jobs.inProgress],["Completed", report.jobs.completed],["Cancelled", report.jobs.cancelled]].map(([label, value]) => <div key={label} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3"><p className="ds-label">{label}</p><p className="ds-step-value mt-1">{value}</p></div>)}</div></SectionCard>
          <SectionCard title="Inventory"><dl className="ds-list tabular-nums">{[["Cost value", money.format(report.inventory.costValue)],["Retail value", money.format(report.inventory.retailValue)],["Low-stock SKUs", String(report.inventory.lowStock)]].map(([label, value]) => <div key={label} className="ds-row justify-between"><dt className="ds-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl></SectionCard>
        </div>
        <SectionCard title="Estimates & invoices">{report.invoiceRows.length === 0 ? <p className="ds-empty">No estimates or invoices yet.</p> : <div className="ds-list">{report.invoiceRows.map((row) => <div key={row.id} className="ds-row"><div className="ds-row-main"><p className="ds-row-title">{row.customerName}</p><p className="ds-row-sub">{row.invoiceNumber}</p></div><div className="flex flex-col items-end gap-1"><p className="font-semibold tabular-nums">{money.format(row.total)}</p><div className="flex flex-wrap justify-end gap-1"><span className="ds-badge ds-badge-gray capitalize">{row.status.replace(/_/g, " ")}</span><span className={`ds-badge capitalize ${row.paymentStatus === "paid" ? "ds-badge-green" : "ds-badge-amber"}`}>{row.paymentStatus.replace(/_/g, " ")}</span></div></div></div>)}</div>}</SectionCard>
      </div>
    </AppShell>
  );
}
