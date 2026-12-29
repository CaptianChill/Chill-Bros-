import Link from "next/link";
import { redirect } from "next/navigation";
import { Mic } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { CustomerFields } from "@/components/customer-fields";
import { TextareaWithAI } from "@/components/textarea-with-ai";
import { getCustomers, getFeeSettings, getPartsCatalog, getPriceBookEntries } from "@/lib/chillbros/queries";
import { getEquipment } from "@/lib/chillbros/equipment-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { createDirectInvoiceAction } from "./actions";
import { CreateDocumentButton } from "./create-button";
import { LineItemsEditor } from "./line-items-editor";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ type?: string; success?: string; error?: string; token?: string; invoice?: string; customer?: string; t?: string }> };

const input = "ds-field";
const label = "ds-field-label";
const section = "ds-card ds-card-pad";

export default async function NewInvoicePage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile) redirect("/sign-in");
  if (!["manager", "office"].includes(profile.role)) redirect("/invoices");
  const params = await searchParams;
  const documentType = params.type === "quote" ? "quote" : "invoice";
  const isQuote = documentType === "quote";
  const [customers, parts, fees, priceBook, equipment] = await Promise.all([getCustomers(), getPartsCatalog(), getFeeSettings(), getPriceBookEntries(), getEquipment(1000)]);
  const selectedCustomerId = customers.some((customer) => customer.id === params.customer) ? String(params.customer) : "";

  return <AppShell title={isQuote ? "New Quote" : "New Invoice"}>
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Link href="/invoices/new?type=quote" aria-current={isQuote ? "page" : undefined} className={`ds-btn ${isQuote ? "ds-btn-primary" : "ds-btn-ghost"}`}>Quote</Link>
        <Link href="/invoices/new?type=invoice" aria-current={!isQuote ? "page" : undefined} className={`ds-btn ${!isQuote ? "ds-btn-primary" : "ds-btn-ghost"}`}>Invoice</Link>
      </div>
      <Link href={`/invoices/voice?type=${documentType}`} className="ds-btn ds-btn-lg w-full"><Mic className="h-5 w-5" />Talk it in</Link>
      <div className="flex flex-wrap gap-x-5">
        <Link href="/invoices" className="ds-link">Documents</Link>
        <Link href="/inventory" className="ds-link">Price book</Link>
        {!isQuote ? <Link href="/payments" className="ds-link">Payments</Link> : null}
      </div>

      {params.error ? <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">{params.error}</div> : null}
      {params.success ? <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
        <p className="font-semibold">{params.success}</p>
        {params.token ? <div className="mt-3 flex flex-wrap gap-2"><Link target="_blank" href={`/portal/${params.token}/document`} className="ds-btn">Open / Print</Link><Link target="_blank" href={`/portal/${params.token}`} className="ds-btn">Customer view</Link></div> : null}
      </div> : null}

      <form action={createDirectInvoiceAction} className="space-y-5" data-draft-key={`billing:${documentType}:${selectedCustomerId || "new"}`} data-draft-label={isQuote ? "New quote" : "New invoice"}>
        <input type="hidden" name="documentType" value={documentType} />
        <section className={section}>
          <h2 className="ds-title">1. Customer</h2>
          <CustomerFields customers={customers} initialCustomerId={selectedCustomerId} input={input} label={label} equipment={equipment.map((unit) => ({ id: unit.id, customerId: unit.customerId, label: `${[unit.manufacturer, unit.model].filter(Boolean).join(" ") || unit.equipmentType}${unit.serialNumber ? ` · S/N ${unit.serialNumber}` : ""}` }))} />
          <div className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Service location<input name="jobLocation" placeholder="Optional" className={`${input} mt-1`} /></label>
              <label className={label}>Description<input name="jobDescription" placeholder={isQuote ? "Quoted work" : "Service performed"} className={`${input} mt-1`} /></label>
            </div>
            <details className="rounded-xl border border-[var(--ds-line)] px-3 py-1"><summary className="ds-link cursor-pointer">+ New equipment</summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className={label}>Equipment type<input name="equipmentType" placeholder="RTU, walk-in freezer, ice machine..." className={`${input} mt-1`} /></label><label className={label}>Manufacturer<input name="equipmentManufacturer" className={`${input} mt-1`} /></label><label className={label}>Model<input name="equipmentModel" className={`${input} mt-1`} /></label><label className={label}>Serial number<input name="equipmentSerial" className={`${input} mt-1`} /></label><label className={label}>Refrigerant<input name="equipmentRefrigerant" className={`${input} mt-1`} /></label></div></details>
            <label className={label}>Job notes<TextareaWithAI name="workPerformed" rows={3} placeholder="Customers can see these" className={`${input} mt-1 resize-y`} /></label>
          </div>
        </section>

        <section className={section}>
          <h2 className="ds-title">2. Labor & parts</h2>
          <LineItemsEditor parts={parts} fees={fees} priceBook={priceBook} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className={label}>Discount $<input name="discount" type="number" min="0" step="0.01" defaultValue="0" className={`${input} mt-1`} /></label>
            <label className={label}>Sales tax %<input name="taxRate" type="number" min="0" max="25" step="0.001" defaultValue="8.25" className={`${input} mt-1`} /></label>
          </div>
          <label className={`${label} mt-3`}>Customer notes<TextareaWithAI name="notes" rows={3} placeholder="Shown on the document" className={`${input} mt-1 resize-y`} /></label>
        </section>

        <section className={section}>
          <h2 className="ds-title">Down payment (optional)</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={label}>Type<select name="downPaymentType" defaultValue="" className={`${input} mt-1`}><option value="">No down payment</option><option value="percent">Percentage %</option><option value="dollar">Dollar $</option></select></label>
            <label className={label}>Amount<input name="downPaymentValue" type="number" min="0" step="0.01" defaultValue="0" className={`${input} mt-1`} /></label>
          </div>
        </section>

        {!isQuote ? <section className={section}>
          <h2 className="ds-title">3. Payment</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={label}>Payment status<select name="paymentStatus" defaultValue="unpaid" className={`${input} mt-1`}><option value="unpaid">Unpaid</option><option value="paid">Paid now</option></select></label>
            <label className={label}>Payment method<select name="paymentMethod" defaultValue="" className={`${input} mt-1`}><option value="">Choose method</option><option value="card">Card (including Square)</option><option value="cash">Cash</option><option value="check">Check</option><option value="ach">ACH / bank transfer</option><option value="cash_app">Cash App</option><option value="venmo">Venmo</option><option value="zelle">Zelle</option></select></label>
            <label className={label}>Payment terms<select name="paymentTerms" defaultValue="due_on_receipt" className={`${input} mt-1`}><option value="due_on_receipt">Due on receipt</option><option value="net_7">Net 7</option><option value="net_15">Net 15</option><option value="net_30">Net 30</option><option value="custom">Custom due date</option></select></label>
            <label className={label}>Custom due date<input name="customDueDate" type="date" className={`${input} mt-1`} /></label>
            <label className={label}>Payer name<input name="payerName" placeholder="Name on payment" className={`${input} mt-1`} /></label>
            <label className={label}>Confirmation / check #<input name="paymentReference" className={`${input} mt-1`} /></label>
            <label className={`${label} sm:col-span-2`}>Payment notes<input name="paymentNotes" placeholder="Internal only" className={`${input} mt-1`} /></label>
          </div>
        </section> : null}

        {/* Repeat the error right above the button: the top-of-page copy is off screen on a phone. */}
        {params.error ? <div role="alert" className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm font-semibold text-rose-200">Not created: {params.error}</div> : null}
        <CreateDocumentButton key={`${params.error ?? "ready"}-${params.t ?? ""}`} label={isQuote ? "Quote" : "Invoice"} />
      </form>
    </div>
  </AppShell>;
}
