import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, FileDown, FileText, Mic, Plus, ReceiptText, Search } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { OwnerEstimateEditor } from "@/components/owner-estimate-editor";
import { getInvoiceV2ById } from "@/lib/chillbros/invoice-v2";
import { InvoiceAdminControls } from "@/components/invoice-admin-controls";
import { getInvoiceCenterData, type InvoiceCenterRow } from "@/lib/chillbros/billing-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { PAYMENT_TERMS_LABELS } from "@/lib/chillbros/types";
import { getEquipmentByCustomer } from "@/lib/chillbros/equipment-queries";
import { createServiceRoleClient } from "@/lib/supabase/service-client";
import { getJob, getPartsCatalog } from "@/lib/chillbros/queries";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ customer?: string; q?: string; status?: string; focus?: string; edit?: string; success?: string; error?: string; missingEmail?: string; created?: string; sent?: string }> };
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const FILTERS = [["active","Active"],["draft","Draft"],["awaiting","Awaiting approval"],["approved_unpaid","Unpaid"],["overdue","Overdue"],["archive","Archive"]] as const;
const STEP_COLOR: Record<(typeof FILTERS)[number][0], string> = { active: "#3894ff", draft: "#7f93ad", awaiting: "#7cc8ff", approved_unpaid: "#ffbe46", overdue: "#ff6060", archive: "#34d38a" };
const TONE_COLOR = { green: "#34d38a", red: "#ff6060", amber: "#ffbe46", blue: "#3894ff", gray: "#5b708c" } as const;
function date(value: string | null) { return value ? new Date(value).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" }) : "—"; }
function time(value: string | null) { return value ? new Date(value).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"; }
function isArchived(row: InvoiceCenterRow) { return row.paymentStatus === "paid" || row.status === "void" || Boolean(row.convertedInvoiceId); }
function visible(row: InvoiceCenterRow, filter: string, query: string) {
  const statusMatch = filter === "active" ? !isArchived(row)
    : filter === "draft" ? row.status === "draft"
    : filter === "awaiting" ? row.status === "awaiting_approval"
    : filter === "approved_unpaid" ? row.status === "approved" && row.paymentStatus !== "paid"
    : filter === "overdue" ? row.daysOverdue > 0
    : filter === "archive" ? isArchived(row)
    : !isArchived(row);
  if (!statusMatch) return false;
  if (!query) return true;
  return [row.invoiceNumber,row.customerName,row.customerEmail,row.customerPhone,row.jobLocation,row.jobScope,row.technicianName,...row.equipment].filter(Boolean).join(" ").toLowerCase().includes(query);
}

export default async function InvoicesPage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile(); if (!profile || !["manager","office"].includes(profile.role)) redirect("/");
  const params = await searchParams;
  const editInvoice = params.focus && params.edit === "1" ? await getInvoiceV2ById(params.focus) : null;
  const editable = Boolean(editInvoice && editInvoice.paymentStatus !== "paid" && !editInvoice.convertedInvoiceId);
  const [editEquipment, editJobEquipmentId, editJob, editCatalog] = editable && editInvoice ? await Promise.all([
    getEquipmentByCustomer(editInvoice.customerId),
    editInvoice.jobId ? createServiceRoleClient().from("chillbros_jobs").select("equipment_id").eq("id", editInvoice.jobId).maybeSingle().then(({ data }) => data?.equipment_id ?? null) : Promise.resolve(null),
    editInvoice.jobId ? getJob(editInvoice.jobId) : Promise.resolve(null),
    getPartsCatalog(),
  ]) : [[], null, null, []];
  const filter = FILTERS.some(([value]) => value === params.status) ? String(params.status) : "active";
  const query = String(params.q || "").trim().toLowerCase();
  const { rows, metrics, loadError } = await getInvoiceCenterData();
  const focused = params.focus ? rows.find((row) => row.id === params.focus) ?? null : null;
  const filtered = focused ? [focused] : rows.filter((row) => (!params.customer || row.customerId === params.customer) && visible(row, filter, query));
  const activeCount = rows.filter((row) => !isArchived(row)).length;
  const archiveCount = rows.length - activeCount;
  const canManage = profile.role === "manager";

  const renderCard = (row: InvoiceCenterRow, simple = false) => {
    const paid = row.paymentStatus === "paid"; const approved = row.status === "approved"; const isQuote = row.invoiceNumber.toUpperCase().startsWith("Q-") || !row.issuedAt; const documentLabel = row.invoiceNumber.startsWith("E-") ? "Estimate" : isQuote ? "Quote" : "Invoice";
    const overdue = !paid && row.daysOverdue > 0;
    const tone = paid ? "green" : row.convertedInvoiceId || row.status === "void" ? "gray" : overdue ? "red" : approved ? (isQuote ? "green" : "amber") : row.status === "awaiting_approval" ? "blue" : "gray";
    const equipmentLabel = row.equipment.length ? row.equipment.slice(0, 2).join(" · ") : row.jobScope?.trim() || "No equipment";
    // The single most useful next step for this document.
    const next: { href: string; label: string; newTab?: boolean } | null = row.convertedInvoiceId ? { href: `/invoices?focus=${row.convertedInvoiceId}`, label: "Open invoice" }
      : row.status === "void" ? null
      : paid ? (row.receiptNumber ? { href: `/portal/${row.portalToken}/receipt`, label: "Open receipt", newTab: true } : null)
      : row.status === "draft" ? { href: `/invoices?focus=${row.id}&edit=1`, label: "Finish draft" }
      : row.status === "awaiting_approval" ? { href: `/invoices?focus=${row.id}`, label: "Get approval" }
      : approved && row.downPaymentAmount > 0 && row.downPaymentStatus !== "paid" ? { href: `/payments?tab=down&invoice=${encodeURIComponent(row.id)}`, label: "Collect down payment" }
      : approved && isQuote ? { href: `/invoices?focus=${row.id}`, label: "Open quote" }
      : approved ? { href: `/payments?invoice=${encodeURIComponent(row.id)}`, label: "Record payment" } : null;
    const showNext = next && !(focused && next.href.startsWith(`/invoices?focus=${row.id}`));
    return <article key={row.id} className="ds-card ds-card-pad" style={{ borderLeft: `4px solid ${TONE_COLOR[tone]}` }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1"><h3 className="truncate text-lg font-semibold">{row.customerName}</h3><p className="ds-muted text-xs">{documentLabel} · {row.invoiceNumber}</p><p className="ds-muted mt-1 line-clamp-1 text-sm">{equipmentLabel}</p></div>
        <p className="shrink-0 text-2xl font-bold tabular-nums">{money.format(row.total)}</p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className={`ds-badge capitalize ds-badge-${tone}`}>{paid ? "Paid" : row.convertedInvoiceId ? "Converted" : approved && !isQuote ? "Unpaid" : row.status.replace(/_/g, " ")}</span>
        {overdue ? <span className="ds-badge ds-badge-red">{row.daysOverdue}d overdue</span> : null}
        {!paid && row.dueAt ? <span className="ds-muted text-xs">Due {date(row.dueAt)}</span> : null}
      </div>
      {showNext && next ? <Link href={next.href} target={next.newTab ? "_blank" : undefined} className="ds-btn ds-btn-primary mt-3 w-full">{next.label}</Link> : null}
      <details open={Boolean(focused)} className="group mt-3 border-t border-[var(--ds-line)]">
        <summary className="ds-link flex w-full cursor-pointer list-none justify-between pt-2"><span>Details & actions</span><span aria-hidden="true" className="ds-muted group-open:hidden">+</span><span aria-hidden="true" className="ds-muted hidden group-open:inline">−</span></summary>
        <div className="pt-2">
          {!simple ? <dl className="ds-list mb-3 text-sm">
            <div className="ds-row"><dt className="ds-label w-20 shrink-0">Billing</dt><dd className="min-w-0">{PAYMENT_TERMS_LABELS[row.paymentTerms]}<span className="ds-muted block text-xs">Due {date(row.dueAt)} · Aging {row.agingBucket}</span></dd></div>
            <div className="ds-row"><dt className="ds-label w-20 shrink-0">Customer</dt><dd className="min-w-0 break-all">{row.customerEmail ?? "No email"}<span className="ds-muted block text-xs">{row.customerPhone ?? "No phone"}</span></dd></div>
            <div className="ds-row"><dt className="ds-label w-20 shrink-0">Service</dt><dd className="min-w-0">{row.jobLocation ?? "Direct invoice"}<span className="ds-muted block text-xs">Updated {time(row.updatedAt)}</span></dd></div>
          </dl> : null}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">{row.status !== "void" ? <Link href={`/portal/${row.portalToken}/document`} target="_blank" className="ds-btn ds-btn-ghost"><FileText className="h-4 w-4" />Document</Link> : null}{row.status !== "void" ? <Link href={`/portal/${row.portalToken}`} target="_blank" className="ds-btn ds-btn-ghost"><ExternalLink className="h-4 w-4" />Customer view</Link> : null}{row.hasApprovedArchive ? <Link href={`/api/portal/${row.portalToken}/pdf?stage=approved`} target="_blank" className="ds-btn ds-btn-ghost"><FileDown className="h-4 w-4" />PDF</Link> : null}{row.receiptNumber ? <Link href={`/portal/${row.portalToken}/receipt`} target="_blank" className="ds-btn ds-btn-ghost"><ReceiptText className="h-4 w-4" />Receipt</Link> : null}</div>
          <div className="mt-3 border-t border-[var(--ds-line)] pt-3"><InvoiceAdminControls invoiceId={row.id} convertedInvoiceId={row.convertedInvoiceId} status={row.status} paymentStatus={row.paymentStatus} taxRate={row.taxRate} paymentTerms={row.paymentTerms} dueAt={row.dueAt} taxExempt={row.customerTaxExempt} taxExemptNote={row.customerTaxExemptNote} hasApprovedArchive={row.hasApprovedArchive} hasPaidArchive={row.hasPaidArchive} canManage={canManage} missingEmail={params.missingEmail === row.id} portalToken={row.portalToken} invoiceNumber={row.invoiceNumber} customerPhone={row.customerPhone} customerEmails={row.customerEmails} issuedAt={row.issuedAt} downPaymentAmount={row.downPaymentAmount} downPaymentStatus={row.downPaymentStatus} /></div>
        </div>
      </details>
    </article>;
  };

  const focusedKind = focused && (focused.invoiceNumber.toUpperCase().startsWith("Q-") || !focused.issuedAt) ? "Quote" : "Invoice";

  return <AppShell title="Invoices">
    <div className="space-y-5">
      {params.success ? <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-sm text-emerald-100">{params.success}</p> : null}
      {params.error ? <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-100">{params.error}</p> : null}
      {loadError ? <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-100">Invoices could not load, so some may be missing. Nothing was deleted. Refresh. If it stays, send support: {loadError}</p> : null}
      {editInvoice && editable ? <OwnerEstimateEditor key={editInvoice.id} invoice={editInvoice} equipment={editEquipment.map((unit) => ({ id: unit.id, label: [[unit.manufacturer, unit.model].filter(Boolean).join(" ") || unit.equipmentType, unit.serialNumber ? `S/N ${unit.serialNumber}` : null].filter(Boolean).join(" · ") }))} currentEquipmentId={editJobEquipmentId} jobParts={editJob?.parts ?? []} catalog={editCatalog.map((part) => ({ id: part.id, name: part.name, partNumber: part.partNumber, retailPrice: part.retailPrice }))} /> : null}
      {editInvoice && !editable ? <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-100">{editInvoice.paymentStatus === "paid" ? "Paid and locked. Use a credit or refund in Manager billing controls." : "This quote was converted. Open the invoice to edit it."}</p> : null}
      {focused ? <><section role="status" className="ds-card ds-card-pad" style={{ borderLeft: `4px solid ${TONE_COLOR.green}` }}><p className="ds-label">{params.created ? `${focusedKind} ${focused.invoiceNumber} saved` : `${focusedKind} ready`}</p><h2 className="ds-title">{params.created && params.sent ? "Sent to the customer" : params.created ? `Now send the ${focusedKind.toLowerCase()}` : `Open and send ${focused.invoiceNumber}`}</h2>{params.created && params.sent ? <p className="mt-1 text-sm">Sent by {params.sent === "sms" ? "text" : "email"}. Don&apos;t create it again.</p> : params.created ? <p className="mt-1 text-sm">Not sent yet. Use Email or Text below. Don&apos;t create it again.</p> : null}</section>{renderCard(focused,true)}<div className="grid grid-cols-2 gap-2"><Link href="/invoices/new?type=invoice" className="ds-btn"><Plus className="h-4 w-4" />New invoice</Link><Link href="/invoices" className="ds-btn ds-btn-ghost">Back</Link></div></> : <>
        <section aria-label="Money status" className="ds-stat-grid">{([["Outstanding", money.format(metrics.outstandingValue), "approved_unpaid"], ["Overdue", money.format(metrics.overdueValue), "overdue"], ["Active", String(activeCount), "active"], ["Archived", String(archiveCount), "archive"]] as const).map(([label, value, target]) => <Link key={label} href={`/invoices?status=${target}`} className="ds-card ds-stat" style={{ borderTop: `3px solid ${STEP_COLOR[target]}` }}><p className="ds-label">{label}</p><p className="ds-stat-value break-words !text-2xl sm:!text-3xl">{value}</p></Link>)}</section>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Link href="/invoices/new?type=invoice" className="ds-btn ds-btn-primary ds-btn-lg"><Plus className="h-5 w-5" />Invoice</Link>
          <Link href="/invoices/new?type=quote" className="ds-btn ds-btn-lg"><Plus className="h-5 w-5" />Quote</Link>
          <Link href="/invoices/voice" className="ds-btn"><Mic className="h-4 w-4" />Talk it in</Link>
          <Link href="/drafts" className="ds-btn ds-btn-ghost">Drafts</Link>
        </div>
        <nav aria-label="Filter documents" className="ds-pipeline">{FILTERS.map(([value, label]) => <Link key={value} href={`/invoices?status=${value}`} aria-current={filter === value ? "page" : undefined} className="ds-step" style={{ "--ds-step": STEP_COLOR[value], background: filter === value ? "var(--cp-raised)" : undefined } as React.CSSProperties}><p className="ds-step-value">{rows.filter((row) => visible(row, value, "")).length}</p><p className="ds-muted text-xs">{label}</p></Link>)}</nav>
        <form className="flex gap-2" action="/invoices" method="get"><input type="hidden" name="status" value={filter}/><label className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-[22px] h-4 w-4 text-[var(--cp-muted)]"/><input name="q" aria-label="Search" defaultValue={params.q ?? ""} placeholder="Customer or number" className="ds-field !pl-10"/></label><button className="ds-btn mt-1.5">Search</button></form>
        <section><div className="ds-section-head"><h2 className="ds-title">{filtered.length} document{filtered.length === 1 ? "" : "s"}</h2></div>{filtered.length ? <div className="grid gap-3 lg:grid-cols-2 lg:items-start">{filtered.map((row) => renderCard(row))}</div> : <p className="ds-empty">Nothing here.</p>}</section>
      </>}
    </div>
  </AppShell>;
}
