import Link from "next/link";
import { Camera, ChevronRight, ClipboardList, ExternalLink, FileText, MapPin, Navigation, Phone, Receipt, Search, Sparkles, StickyNote, Wrench } from "lucide-react";

import { ClientPortalActions } from "@/components/client-portal-actions";
import { EstimateAdjustmentsEditor } from "@/components/estimate-adjustments-editor";
import { EstimateComposer } from "@/components/estimate-composer";
import { FoldSection } from "@/components/fold-section";
import { MediaAccordion } from "@/components/media-accordion";
import { OwnerEstimateEditor } from "@/components/owner-estimate-editor";
import { StatusPill } from "@/components/status-pill";
import { TechnicianJobEditor } from "@/components/technician-job-editor";
import type { EquipmentRecord } from "@/lib/chillbros/equipment-queries";
import type { DetailedInvoice } from "@/lib/chillbros/types";
import type { DispatchJob } from "@/lib/chillbros/operations-queries";
import type { PaymentSettings } from "@/lib/chillbros/payment-settings";
import { JOB_STATUS_LABELS, type Job, type PartsCatalogItem } from "@/lib/chillbros/types";

const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
// Big thumb targets for the current call.
const tool = "ds-btn ds-btn-lg !flex-col !gap-1 !px-1 !py-2 text-center !text-xs leading-tight";
const label = "ds-label";

type Totals = { subtotal: number; total: number; balanceAfterDownPayment: number };
type SuggestedItem = { label: string; description?: string; quantity?: number; unitPrice?: number };

export type TechnicianViewProps = {
  isManager: boolean;
  profileId: string;
  fieldJobs: DispatchJob[];
  selectedId: string | null;
  job: Job | null;
  invoice: DetailedInvoice | null;
  totals: Totals | null;
  partsCatalog: PartsCatalogItem[];
  equipment: EquipmentRecord[];
  paymentSettings: PaymentSettings;
  suggestedItems: SuggestedItem[];
  callHref: string | null;
  directionsHref: string | null;
};

export function TechnicianView(p: TechnicianViewProps) {
  const { isManager, fieldJobs, selectedId, job, invoice, totals, equipment } = p;
  const photoCount = job ? job.beforePhotos.length + job.afterPhotos.length : 0;

  return <div className="space-y-4">
    {fieldJobs.length > 1 ? <nav aria-label={isManager ? "Active field jobs" : "My calls"} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {fieldJobs.map((item) => {
        const on = item.id === selectedId;
        return <Link key={item.id} href={`/technician?job=${item.id}`} aria-current={on ? "true" : undefined} className={`min-h-[60px] min-w-[180px] max-w-[220px] shrink-0 rounded-xl border px-3 py-2 text-left transition ${on ? "border-[var(--cp-accent)] bg-[var(--cp-raised)]" : "border-[var(--ds-line)] bg-[var(--cp-surface)] hover:border-[var(--ds-line-strong)]"}`}>
          <p className="truncate text-sm font-semibold">{item.customerName}</p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--cp-accent)]">{JOB_STATUS_LABELS[item.status]}{item.scheduledWindow ? ` · ${item.scheduledWindow}` : ""}</p>
          {isManager ? <p className="ds-muted mt-0.5 truncate text-[11px]">{item.assignedTechName ?? "Unassigned"}</p> : null}
        </Link>;
      })}
    </nav> : null}

    {!job ? <div className="ds-empty">
      <p className="font-semibold">No active call</p>
      {isManager ? <Link href="/dispatch" className="ds-btn mt-3">Open Dispatch<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link> : null}
    </div> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:items-start">
      <section aria-label="Current call" className="ds-card ds-card-pad min-w-0 space-y-3 text-left">
        <header className="space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={label}>{isManager ? "Field override" : "Current call"}</p>
              <h2 className="mt-0.5 break-words !text-2xl font-bold leading-tight">{job.customerName}</h2>
            </div>
            <StatusPill tone="emerald">{JOB_STATUS_LABELS[job.status]}</StatusPill>
          </div>
          <p className="flex items-start gap-1.5 text-sm"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" /><span className="min-w-0">{job.location ?? "No location"}</span></p>
          {job.scheduledWindow || isManager ? <p className="text-xs text-[var(--cp-accent)]">{[job.scheduledWindow, isManager ? (job.assignedTechName ? `Tech: ${job.assignedTechName}` : "Unassigned") : null].filter(Boolean).join(" · ")}</p> : null}
        </header>

        <nav aria-label="Call tools" className="grid grid-cols-3 gap-2">
          {p.callHref ? <a href={p.callHref} className={`${tool} ds-btn-primary`}><Phone className="h-5 w-5" aria-hidden="true" />Call customer</a> : <span className={`${tool} opacity-40`} aria-disabled="true"><Phone className="h-5 w-5" aria-hidden="true" />No phone</span>}
          {p.directionsHref ? <a href={p.directionsHref} target="_blank" rel="noopener noreferrer" className={`${tool} ds-btn-primary`}><Navigation className="h-5 w-5" aria-hidden="true" />Directions</a> : <span className={`${tool} opacity-40`} aria-disabled="true"><Navigation className="h-5 w-5" aria-hidden="true" />No address</span>}
          <Link href={`/tech-assist/${job.id}`} className={tool}><Sparkles className="h-5 w-5" aria-hidden="true" />Tech Assist</Link>
          <Link href={`/field-notes?job=${job.id}`} className={tool}><StickyNote className="h-5 w-5" aria-hidden="true" />Add note</Link>
          <Link href="/parts-lookup" className={tool}><Search className="h-5 w-5" aria-hidden="true" />Parts Pro</Link>
        </nav>

        <details className="group rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] px-3 py-2">
          <summary className="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden">
            <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cp-accent)]" aria-hidden="true" />
            <span className="min-w-0 flex-1"><span className={label}>Complaint</span><span className="mt-0.5 line-clamp-2 text-sm leading-5 group-open:hidden">{job.scope ?? "Not entered"}</span></span>
            <ChevronRight className="ds-muted mt-0.5 h-4 w-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
          </summary>
          <p className="mt-1 whitespace-pre-line pl-6 text-sm leading-6">{job.scope ?? "Not entered"}</p>
        </details>

        <TechnicianJobEditor job={job} partsCatalog={p.partsCatalog} />
      </section>

      <div className="min-w-0 space-y-3">
        <FoldSection
          title={isManager ? "Pricing & approval" : "Estimate & approval"}
          icon={<Receipt className="h-4 w-4" />}
          meta={invoice ? `${invoice.invoiceNumber} · ${money(totals?.total ?? 0)}` : "No estimate"}
          badge={invoice ? <StatusPill tone={invoice.status === "approved" ? "emerald" : "amber"}>{invoice.status === "approved" ? "Approved" : "Awaiting"}</StatusPill> : null}
        >
          {invoice ? <div className="space-y-3">
            <ul className="divide-y divide-[var(--ds-line)] rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] px-3">
              {invoice.lineItems.map((item) => <li key={item.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0"><p className="text-sm font-medium">{item.label}</p><p className="text-[11px] text-[var(--cp-accent)]">Qty {item.quantity} × {money(item.unitPrice)}{item.taxable ? " · taxable" : ""}</p>{item.description ? <p className="ds-muted text-[11px] leading-4">{item.description}</p> : null}</div>
                <p className="shrink-0 text-sm font-semibold">{money(item.amount)}</p>
              </li>)}
            </ul>
            {totals ? <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt className="ds-muted">Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
              {invoice.discountAmount > 0 ? <div className="flex justify-between text-[var(--cp-success)]"><dt>Discount</dt><dd>−{money(invoice.discountAmount)}</dd></div> : null}
              {invoice.taxAmount > 0 ? <div className="flex justify-between"><dt className="ds-muted">Tax</dt><dd>{money(invoice.taxAmount)}</dd></div> : null}
              <div className="flex justify-between border-t border-[var(--ds-line)] pt-1 text-base font-semibold"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
              {invoice.downPaymentAmount > 0 ? <><div className="flex justify-between text-[var(--cp-warning)]"><dt>Down payment</dt><dd>{money(invoice.downPaymentAmount)}</dd></div><div className="flex justify-between text-xs"><dt className="ds-muted">Balance after down payment</dt><dd>{money(totals.balanceAfterDownPayment)}</dd></div></> : null}
            </dl> : null}
            {isManager && invoice.status !== "approved" ? <OwnerEstimateEditor invoice={invoice} /> : null}
            <EstimateAdjustmentsEditor invoice={invoice} />
            {isManager && invoice.status === "approved" ? <p className="rounded-xl border border-[var(--cp-warning)] px-3 py-2 text-xs leading-5 text-[var(--cp-warning)]">Approved pricing is locked. Audited corrections: <Link href="/invoices" className="font-semibold underline">Invoice Center</Link>.</p> : null}
            <ClientPortalActions invoice={invoice} paymentSettings={p.paymentSettings} />
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/portal/${invoice.portalToken}`} target="_blank" className="ds-btn"><ExternalLink className="h-4 w-4" aria-hidden="true" />Customer view</Link>
              <Link href={`/portal/${invoice.portalToken}/document`} target="_blank" className="ds-btn"><FileText className="h-4 w-4" aria-hidden="true" />Full document</Link>
            </div>
          </div> : <EstimateComposer key={job.id} jobId={job.id} profileId={p.profileId} suggestedItems={p.suggestedItems} />}
        </FoldSection>

        <FoldSection title="Equipment on site" icon={<Wrench className="h-4 w-4" />} meta={equipment.length ? `${equipment.length} unit${equipment.length === 1 ? "" : "s"}` : "No units"}>
          {equipment.length === 0 ? <p className="ds-muted text-sm">No units on file</p> : <ul className="space-y-2">{equipment.map((asset) => <li key={asset.id}>
            <Link href={`/equipment/${asset.id}`} className="block rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] px-3 py-2 transition hover:border-[var(--ds-line-strong)]">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{asset.equipmentType}</p>
                {asset.refrigerant ? <StatusPill>{asset.refrigerant}</StatusPill> : null}
              </div>
              <p className="text-xs">{[asset.manufacturer, asset.model].filter(Boolean).join(" · ") || "Make/model not recorded"}</p>
              <p className="ds-muted text-[11px]">Serial {asset.serialNumber ?? "not recorded"}</p>
              {asset.notes ? <p className="mt-1 line-clamp-2 text-xs leading-5">{asset.notes}</p> : null}
              <p className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--cp-accent)]">Unit record<ChevronRight className="h-3 w-3" aria-hidden="true" /></p>
            </Link>
          </li>)}</ul>}
        </FoldSection>

        <FoldSection title="Before & after photos" icon={<Camera className="h-4 w-4" />} meta={photoCount ? `${photoCount} photo${photoCount === 1 ? "" : "s"}` : "None yet"}>
          <MediaAccordion jobId={job.id} beforePhotos={job.beforePhotos} afterPhotos={job.afterPhotos} bare />
        </FoldSection>
      </div>
    </div>}
  </div>;
}
