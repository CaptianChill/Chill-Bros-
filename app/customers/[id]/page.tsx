import Link from "next/link";
import { Archive, ChevronRight, FilePenLine, FileText, Mail, MapPin, MessageSquareText, Phone, Plus, Wrench } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { CustomerEditor } from "@/components/customer-editor";
import { EquipmentAdmin } from "@/components/equipment-admin";
import { JobDispatchControl } from "@/components/job-dispatch-control";
import { OpenFormDrafts } from "@/components/open-form-drafts";
import { SectionCard } from "@/components/section-card";
import { StatusPill } from "@/components/status-pill";
import { getCustomerProfile } from "@/lib/chillbros/customer-profile";
import { getActiveTechnicians } from "@/lib/chillbros/operations-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export default async function CustomerProfilePage({ params }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile || !["manager", "office"].includes(profile.role)) redirect("/");
  const { id } = await params;
  const [data, technicians] = await Promise.all([getCustomerProfile(id), getActiveTechnicians()]);
  if (!data) notFound();
  const activeJobs = data.jobs.filter((job) => !job.archivedAt && ["scheduled", "in_progress"].includes(job.status));
  const activePlans = data.agreements.filter((plan) => ["accepted", "active"].includes(plan.status));
  const openDocuments = data.documents.filter((document) => document.paymentStatus !== "paid" && document.status !== "void");
  const archivedDocuments = data.documents.filter((document) => document.paymentStatus === "paid" || document.status === "void");
  const outstandingBalance = data.documents.filter((document) => document.status === "approved" && document.paymentStatus !== "paid").reduce((sum, document) => sum + document.total, 0);
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  const { phone, email, address } = data.customer;

  return <AppShell title={data.customer.name}>
    <div className="space-y-4">
      <section className="ds-card ds-card-pad" aria-label="Contact">
        <p className="ds-muted break-words text-sm">{[phone, email, address].filter(Boolean).join(" · ") || "No contact details"}</p>
        {phone || email || address ? <div className="mt-3 grid grid-cols-4 gap-2 [&>a]:flex-col [&>a]:!gap-1 [&>a]:!px-1 [&>a]:!text-xs">
          {phone ? <><a href={`tel:${phone}`} className="ds-btn"><Phone className="h-4 w-4" />Call</a><a href={`sms:${phone}`} className="ds-btn"><MessageSquareText className="h-4 w-4" />Text</a></> : null}
          {email ? <a href={`mailto:${email}`} className="ds-btn"><Mail className="h-4 w-4" />Email</a> : null}
          {address ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer" className="ds-btn"><MapPin className="h-4 w-4" />Map</a> : null}
        </div> : null}
        <Link href={`/jobs/new?customer=${data.customer.id}`} className="ds-btn ds-btn-primary ds-btn-lg mt-2 w-full"><Plus className="h-5 w-5" aria-hidden="true" />New call</Link>
        <div className="mt-2 grid grid-cols-2 gap-2"><Link href={`/invoices/new?type=quote&customer=${encodeURIComponent(data.customer.id)}`} className="ds-btn">+ Quote</Link><Link href={`/invoices/new?type=invoice&customer=${encodeURIComponent(data.customer.id)}`} className="ds-btn">+ Invoice</Link></div>
        <Link href={`/customers/${data.customer.id}/timeline`} className="ds-link mt-2">Timeline</Link>
      </section>

      <section aria-label="Summary" className="ds-stat-grid">
        <a href="#documents" className="ds-card ds-stat" style={{ borderTop: `3px solid ${outstandingBalance > 0 ? "#ffbe46" : "#34d38a"}` }}><p className="ds-label">Outstanding</p><p className="ds-stat-value break-words !text-2xl">{money.format(outstandingBalance)}</p></a>
        <a href="#documents" className="ds-card ds-stat" style={{ borderTop: "3px solid #3894ff" }}><p className="ds-label">Open documents</p><p className="ds-stat-value !text-2xl">{openDocuments.length}</p></a>
        <a href="#service-history" className="ds-card ds-stat" style={{ borderTop: "3px solid #7cc8ff" }}><p className="ds-label">Open calls</p><p className="ds-stat-value !text-2xl">{activeJobs.length}</p></a>
        <a href="#equipment" className="ds-card ds-stat" style={{ borderTop: "3px solid #7f93ad" }}><p className="ds-label">Equipment</p><p className="ds-stat-value !text-2xl">{data.equipment.length}</p></a>
      </section>

      <SectionCard id="documents" className="scroll-mt-32" title="Open work">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            {openDocuments.length === 0 ? <p className="ds-empty">No open documents.</p> : openDocuments.map((document) => {
              const linkedJob = document.jobId ? data.jobs.find((job) => job.id === document.jobId) : null;
              const jobIsFieldActive = Boolean(linkedJob && !linkedJob.archivedAt && ["scheduled", "in_progress"].includes(linkedJob.status));
              const editHref = document.status === "approved" ? `/invoices?focus=${encodeURIComponent(document.id)}` : jobIsFieldActive ? `/technician?job=${encodeURIComponent(document.jobId!)}` : `/invoices?focus=${encodeURIComponent(document.id)}&edit=1`;
              return <div key={document.id} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3" style={{ borderLeft: `4px solid ${document.status === "approved" ? "#ffbe46" : "#3894ff"}` }}>
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="inline-flex items-center gap-2 font-semibold"><FilePenLine className="h-4 w-4 text-[var(--cp-accent)]" />{document.invoiceNumber}</p><p className="ds-muted mt-1 text-xs capitalize">{document.status.replace(/_/g, " ")} • {document.paymentStatus.replace(/_/g, " ")}</p></div><div className="shrink-0 text-right"><p className="text-lg font-bold tabular-nums">{money.format(document.total)}</p><span className={`ds-badge ${document.status === "approved" ? "ds-badge-amber" : "ds-badge-blue"}`}>{document.status === "approved" ? "Ready · unpaid" : "In progress"}</span></div></div>
                <Link href={editHref} className="ds-btn ds-btn-primary mt-3 w-full">{document.status === "approved" ? "Manage" : "Edit / Continue"}</Link>
                <div className="mt-2 grid grid-cols-2 gap-2"><Link href={`/portal/${document.portalToken}/document`} target="_blank" className="ds-btn ds-btn-ghost"><FileText className="h-4 w-4" />Open</Link><Link href={`/portal/${document.portalToken}`} target="_blank" className="ds-btn ds-btn-ghost">Customer view</Link></div>
              </div>;
            })}
          </div>
          <div className="space-y-2"><p className="ds-label">Saved drafts</p><OpenFormDrafts customerId={data.customer.id} profileId={profile.id} /></div>
        </div>
      </SectionCard>

      <section id="equipment" aria-labelledby="customer-equipment-title" className="ds-card ds-card-pad scroll-mt-32">
        <div className="ds-section-head"><h2 id="customer-equipment-title" className="ds-title">Equipment</h2><span className="ds-badge ds-badge-blue">{data.equipment.length}</span></div>
        {data.equipment.length === 0 ? <p className="ds-empty">No equipment yet.</p> : (
          <div className="ds-list">
            {data.equipment.map((unit) => (
              <Link key={unit.id} href={`/equipment/${unit.id}`} className="ds-row">
                <Wrench className="h-5 w-5 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
                <span className="ds-row-main">
                  <span className="ds-row-title block">{[unit.manufacturer, unit.model].filter(Boolean).join(" ") || unit.equipmentType}</span>
                  <span className="ds-row-sub block">{[unit.equipmentType, unit.serialNumber ? `S/N ${unit.serialNumber}` : null, unit.assetTag].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[var(--cp-muted)]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard id="service-history" className="scroll-mt-32" title="Service history">
          {data.jobs.length === 0 ? <p className="ds-empty">No service calls yet.</p> : <div className="space-y-2">{data.jobs.map((job) => <details key={job.id} className={`rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3 ${job.archivedAt ? "opacity-70" : ""}`}><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3"><div className="min-w-0"><p className="text-sm font-semibold">{job.scheduledWindow ?? new Date(job.createdAt).toLocaleDateString("en-US")}</p><p className="ds-muted text-xs">{job.assignedTechName ?? "Unassigned"} • {job.location ?? "No location"}</p></div><StatusPill tone={job.status === "completed" ? "emerald" : job.status === "cancelled" ? "rose" : "amber"}>{job.archivedAt ? "archived" : job.status.replace(/_/g, " ")}</StatusPill></summary><div className="mt-3 space-y-2 text-sm">{job.scope ? <p><span className="ds-muted">Scope:</span> {job.scope}</p> : null}{job.workPerformed ? <p className="whitespace-pre-wrap"><span className="ds-muted">Work:</span> {job.workPerformed}</p> : null}{!job.archivedAt && ["scheduled", "in_progress"].includes(job.status) ? <>
                <Link href={`/technician?job=${encodeURIComponent(job.id)}`} className="ds-btn ds-btn-primary w-full">Edit / Continue call</Link>
                <JobDispatchControl jobId={job.id} currentTechId={job.assignedTechId} technicians={technicians} />
              </> : null}</div></details>)}</div>}
        </SectionCard>

        <SectionCard title={`Service plans (${activePlans.length} active)`}>
          <Link href={`/agreements?customer=${encodeURIComponent(data.customer.id)}`} className="ds-btn mb-3 w-full">New service plan</Link>
          {data.agreements.length === 0 ? <p className="ds-empty">No plans yet.</p> : <div className="space-y-2">{data.agreements.map((plan) => <div key={plan.id} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{plan.title}</p><p className="ds-muted mt-1 text-xs">{plan.agreementNumber} • {plan.monthlyTotal.toLocaleString("en-US", { style: "currency", currency: "USD" })}/month</p></div><StatusPill tone={plan.status === "active" || plan.status === "accepted" ? "emerald" : plan.status === "cancelled" ? "rose" : "amber"}>{plan.status}</StatusPill></div><Link href={`/agreements?plan=${encodeURIComponent(plan.id)}`} className="ds-btn ds-btn-primary mt-3 w-full">Edit / Continue</Link><div className="mt-2 grid grid-cols-2 gap-2"><Link href={`/agreement/${plan.portalToken}`} className="ds-btn ds-btn-ghost"><FileText className="h-4 w-4" />Customer quote</Link><Link href={`/agreement/${plan.portalToken}/document`} className="ds-btn ds-btn-ghost">Print</Link></div></div>)}</div>}
        </SectionCard>
      </div>

      <details className="ds-card ds-card-pad">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3"><span className="ds-title inline-flex items-center gap-2"><Archive className="h-4 w-4 text-[var(--cp-muted)]" />Past billing</span><span className="ds-badge ds-badge-gray">{archivedDocuments.length}</span></summary>
        <div className="ds-list mt-2">{archivedDocuments.length === 0 ? <p className="ds-empty">None yet.</p> : archivedDocuments.map((document) => <div key={document.id} className="ds-row flex-wrap"><div className="ds-row-main"><p className="ds-row-title">{document.invoiceNumber}</p><span className={`ds-badge ${document.paymentStatus === "paid" ? "ds-badge-green" : "ds-badge-gray"}`}>{document.paymentStatus === "paid" ? "Paid" : "Void"}</span></div><div className="flex gap-2">{document.status !== "void" ? <Link href={`/portal/${document.portalToken}/document`} target="_blank" className="ds-btn ds-btn-ghost">Document</Link> : null}<Link href={`/invoices?focus=${encodeURIComponent(document.id)}`} className="ds-btn ds-btn-ghost">Record</Link></div></div>)}</div>
      </details>

      <SectionCard title="Manage equipment"><EquipmentAdmin customers={[data.customer]} equipment={data.equipment} canDelete={profile.role === "manager"} /></SectionCard>
      <SectionCard title="Edit customer"><CustomerEditor customer={data.customer} /></SectionCard>
    </div>
  </AppShell>;
}
