"use client";

import Link from "next/link";
import { useState } from "react";
import { Archive, Mail, MessageSquareText, RefreshCw, ReceiptText, Send, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { overrideQuoteToEstimateAction, convertQuoteToInvoiceAction, recordCustomerApprovalAction, finalizeInvoiceAction, saveCustomerEmailAndSendAction, ensureInvoiceArchiveAction, recordInvoiceAdjustmentAction, sendInvoiceCommunicationAction, updateInvoiceBillingSettingsAction } from "@/lib/chillbros/billing-actions";
import { markInvoicePaidV2Action } from "@/lib/chillbros/estimate-actions-v2";
import { revokeEstimateAction } from "@/lib/chillbros/mutations";
import type { InvoiceAdjustmentType, InvoiceStatus, PaymentStatus, PaymentTerms } from "@/lib/chillbros/types";

type Props = {
  invoiceId: string;
  status: InvoiceStatus;
  paymentStatus: PaymentStatus;
  taxRate: number;
  paymentTerms: PaymentTerms;
  dueAt: string | null;
  taxExempt: boolean;
  taxExemptNote: string | null;
  hasApprovedArchive: boolean;
  hasPaidArchive: boolean;
  canManage: boolean;
  missingEmail?: boolean;
  portalToken: string;
  invoiceNumber: string;
  customerPhone: string | null;
  /** The customer's saved emails (main first, then CC list). */
  customerEmails?: string[];
  issuedAt: string | null;
  convertedInvoiceId?: string | null;
  downPaymentAmount?: number;
  downPaymentStatus?: PaymentStatus;
};

// Shared button and field looks (design-system classes).
const BTN = "ds-btn ds-btn-ghost";
const PRIMARY = "ds-btn ds-btn-primary";
const GREEN = "ds-btn !border-emerald-400/50 !text-emerald-200";
const AMBER = "ds-btn ds-btn-ghost !border-amber-400/40 !text-amber-100";
const RED = "ds-btn ds-btn-ghost !border-rose-500/40 !text-rose-200";

function inputDate(value: string | null) { return value ? new Date(value).toISOString().slice(0, 10) : ""; }

export function InvoiceAdminControls(props: Props) {
  const router = useRouter();
  const [taxRate, setTaxRate] = useState(String(props.taxRate));
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(props.paymentTerms);
  const [dueDate, setDueDate] = useState(inputDate(props.dueAt));
  const [taxExempt, setTaxExempt] = useState(props.taxExempt);
  const [taxExemptNote, setTaxExemptNote] = useState(props.taxExemptNote ?? "");
  const [adjustmentType, setAdjustmentType] = useState<InvoiceAdjustmentType>(props.paymentStatus === "paid" ? "refund" : "credit");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [needsEmail, setNeedsEmail] = useState(Boolean(props.missingEmail));
  const [email, setEmail] = useState("");
  const [sendToEmail, setSendToEmail] = useState("");
  const savedEmails = props.customerEmails ?? [];
  // Only the main email is ticked to start; tick anyone else who should get it.
  const [pickedEmails, setPickedEmails] = useState<string[]>(savedEmails.slice(0, 1));
  const togglePicked = (address: string) => setPickedEmails((current) => current.includes(address) ? current.filter((item) => item !== address) : [...current, address]);
  const [sendToPhone, setSendToPhone] = useState("");
  const [approvalWay, setApprovalWay] = useState("signed");
  const taxLocked = props.status === "approved";
  const isAwaitingApproval = props.status === "awaiting_approval";
  const isQuote = props.invoiceNumber.toUpperCase().startsWith("Q-") || !props.issuedAt;
  const documentLabel = props.invoiceNumber.startsWith("E-") ? "estimate" : isQuote ? "quote" : "invoice";

  const run = async (task: () => Promise<{ ok: boolean; error?: string; status?: string; data?: { recipient?: string | null; status?: string; invoiceId?: string } }>, success: string, keepVisible = false) => {
    if (pending) return;
    setMessage(null);
    setError(null);
    setPending(true);
    try {
      const result = await task();
      if (keepVisible) {
        const query = new URLSearchParams({ focus: props.invoiceId });
        if (result.ok) query.set("success", result.data?.recipient ? success + " Receipt sent to " + result.data.recipient + "." : success);
        else query.set("error", result.error ?? "Action failed.");
        if (result.status === "skipped") query.set("missingEmail", props.invoiceId);
        router.replace("/invoices?" + query.toString());
        router.refresh();
        return;
      }
      if (!result.ok) {
        setError(result.error ?? "Action failed.");
        if (result.status === "skipped") setNeedsEmail(true);
        router.refresh();
        return;
      }
      setMessage(result.data?.recipient ? `${success} Sent to ${result.data.recipient}.` : success);
      setNeedsEmail(false);
      if (props.missingEmail) router.replace("/invoices?focus=" + props.invoiceId);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Action failed. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const send = (channel: "email" | "sms", reminder = false) => run(async () => {
    let override = sendToPhone.trim();
    if (channel === "email") {
      const extra = sendToEmail.split(/[\s,;]+/).map((item) => item.trim()).filter(Boolean);
      const chosen = [...new Set([...pickedEmails, ...extra])];
      if (savedEmails.length > 1 && !chosen.length) return { ok: false, error: "Tick at least one email to send to." };
      override = chosen.join(", ");
    }
    const result = await sendInvoiceCommunicationAction(props.invoiceId, channel, reminder, override || undefined);
    return result;
  }, reminder ? `Reminder sent by ${channel}.` : `${channel === "email" ? "Email" : "Text"} sent.`);

  const textFromMyPhone = () => {
    if (!props.customerPhone) return;
    const portalUrl = `${window.location.origin}/portal/${props.portalToken}`;
    window.location.href = `sms:${props.customerPhone.replace(/[^+\d]/g, "")}?&body=${encodeURIComponent(`Chill Pros ${props.invoiceNumber}: ${portalUrl}`)}`;
  };

  if (props.convertedInvoiceId) return <Link href={`/invoices?focus=${props.convertedInvoiceId}`} className={PRIMARY + " w-full"}>Open converted invoice</Link>;

  return <div className="space-y-3">
    {pending ? <p className="rounded-xl border border-[var(--ds-line-strong)] bg-[var(--cp-raised)] px-3 py-2 text-sm">Working on {documentLabel}…</p> : null}
    {message ? <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{message}</p> : null}
    {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p> : null}

    {props.canManage && isQuote && props.status !== "void" && props.paymentStatus !== "paid" ? <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--ds-line-strong)] p-3">
      {<button type="button" disabled={pending || props.status !== "approved"} onClick={() => void run(async () => {
        const result = await convertQuoteToInvoiceAction(props.invoiceId);
        if (result.ok) router.push(`/invoices?focus=${result.data.invoiceId}&created=1`);
        return result;
      }, "Invoice ready.")} className={PRIMARY + " w-full sm:w-auto"}>{props.convertedInvoiceId ? "Open converted invoice" : "Convert to Invoice"}</button> }
      {props.invoiceNumber.toUpperCase().startsWith("Q-") && !props.convertedInvoiceId ? <label className="rounded-xl border border-amber-400/25 px-3 py-2 text-xs text-amber-100">Billing Override / Document Type <select aria-label="Billing Override / Document Type" value="quote" disabled={pending} onChange={(event) => { if (event.target.value === "estimate") void run(() => overrideQuoteToEstimateAction(props.invoiceId), "Changed to Estimate."); }} className="ml-2 min-h-9 rounded-lg bg-[var(--cp-field)] p-1 text-white"><option value="quote">Quote</option><option value="estimate">Estimate</option></select></label> : null}
      {isAwaitingApproval ? <div className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/[0.06] p-2">
        <label className="text-xs text-emerald-100">Customer approved by <select aria-label="How the customer approved" value={approvalWay} disabled={pending} onChange={(event) => setApprovalWay(event.target.value)} className="ml-1 min-h-9 rounded-lg bg-[var(--cp-field)] p-1 text-white"><option value="signed">Signed paper copy</option><option value="email">Email</option><option value="phone">Phone</option><option value="text">Text message</option><option value="in_person">In person</option></select></label>
        <button type="button" disabled={pending} onClick={() => void run(() => recordCustomerApprovalAction(props.invoiceId, approvalWay), "Approved. Job is on Schedule → Needs scheduling.")} className={PRIMARY + " w-full sm:w-auto"}>Mark customer approved</button>
      </div> : null}
      {props.status === "approved" && Number(props.downPaymentAmount ?? 0) > 0 && props.downPaymentStatus !== "paid" ? <Link href={`/payments?tab=down&invoice=${encodeURIComponent(props.invoiceId)}`} className={AMBER}>Record ${Number(props.downPaymentAmount).toFixed(2)} down payment</Link> : null}
      {props.status === "approved" ? <Link href="/schedule#needs-scheduling" className={BTN}>Schedule the work</Link> : null}
      {props.status !== "approved" ? <p className="w-full text-xs text-amber-200">Approval is required before conversion.</p> : null}
    </div> : null}

    {needsEmail || props.missingEmail ? <form data-no-draft onSubmit={(event) => { event.preventDefault(); void run(() => saveCustomerEmailAndSendAction(props.invoiceId, email), "Email saved."); }} className="flex flex-wrap gap-2">
      <label className="ds-field-label min-w-0 flex-1">Customer email<input required type="email" multiple value={email} onChange={(event) => setEmail(event.target.value)} className="ds-field" /></label>
      <button type="submit" disabled={pending} className={PRIMARY + " self-end"}>Save email & send</button>
    </form> : null}
    {savedEmails.length > 1 ? <fieldset className="rounded-xl border border-[var(--ds-line)] px-3 py-2">
      <legend className="ds-label px-1">Email to</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {savedEmails.map((address) => <label key={address} className="flex min-h-9 items-center gap-2 break-all text-sm">
          <input type="checkbox" checked={pickedEmails.includes(address)} onChange={() => togglePicked(address)} className="h-4 w-4 accent-[var(--cp-action)]" />
          {address}
        </label>)}
      </div>
    </fieldset> : null}
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="ds-field-label">{savedEmails.length > 1 ? "Also send to" : "Different email"}<input type="email" multiple value={sendToEmail} onChange={(e) => setSendToEmail(e.target.value)} placeholder="This send only" className="ds-field" /></label>
      <label className="ds-field-label">Different number<input type="tel" inputMode="tel" value={sendToPhone} onChange={(e) => setSendToPhone(e.target.value)} placeholder="This send only" className="ds-field" /></label>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {props.status !== "void" && props.paymentStatus !== "paid" ? <Link href={"/invoices?focus=" + props.invoiceId + "&edit=1"} className={BTN}>Edit</Link> : null}
      {["draft", "awaiting_approval"].includes(props.status) && props.paymentStatus !== "paid" ? <>
        <button type="button" disabled={pending} onClick={() => void run(() => finalizeInvoiceAction(props.invoiceId), "Invoice finalized.")} className={BTN}>Finalize</button>
      </> : null}

      {props.canManage && props.status === "approved" && props.paymentStatus !== "paid" ? <button type="button" disabled={pending} onClick={() => void run(() => markInvoicePaidV2Action(props.invoiceId), "Payment recorded.", true)} className={GREEN}>Mark paid</button> : null}
      <button type="button" disabled={pending} onClick={() => void send("email")} className={BTN}><Mail className="h-4 w-4" />{props.paymentStatus === "paid" ? "Email receipt" : isQuote ? "Email quote" : "Email invoice"}</button>
      <button type="button" disabled={pending} onClick={() => void send("sms")} className={BTN}><MessageSquareText className="h-4 w-4" />{props.paymentStatus === "paid" ? "Text receipt" : isQuote ? "Text quote" : "Text invoice"}</button>
      {props.customerPhone ? <button type="button" onClick={textFromMyPhone} className={BTN}><MessageSquareText className="h-3.5 w-3.5" />{props.paymentStatus === "paid" ? "Text receipt from my phone" : "Text from my phone"}</button> : null}
      {props.status === "approved" && props.paymentStatus !== "paid" ? <button type="button" disabled={pending} onClick={() => void send("email", true)} className={AMBER}><Send className="h-3.5 w-3.5" />Email reminder</button> : null}
      {props.status === "approved" && !props.hasApprovedArchive ? <button type="button" disabled={pending} onClick={() => void run(async () => { const result = await ensureInvoiceArchiveAction(props.invoiceId, "approved"); return result.ok ? { ok: true } : { ok: false, error: result.error }; }, "Approved PDF archive created.")} className={BTN}><Archive className="h-3.5 w-3.5" />Build approved PDF</button> : null}
      {props.paymentStatus === "paid" && !props.hasPaidArchive ? <button type="button" disabled={pending} onClick={() => void run(async () => { const result = await ensureInvoiceArchiveAction(props.invoiceId, "paid"); return result.ok ? { ok: true } : { ok: false, error: result.error }; }, "Paid PDF archive created.")} className={GREEN}><ReceiptText className="h-3.5 w-3.5" />Build paid PDF</button> : null}
    </div>

    {props.canManage ? <details className="rounded-xl border border-[var(--ds-line)] p-3">
      <summary className="ds-link cursor-pointer">Manager billing controls</summary>
      <div className="mt-4 space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="ds-field-label">Tax rate %<input type="number" min="0" max="25" step="0.001" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} disabled={taxLocked || pending} className="ds-field disabled:opacity-45" /></label>
          <label className="ds-field-label">Payment terms<select value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value as PaymentTerms)} disabled={pending} className="ds-field"><option value="due_on_receipt">Due on receipt</option><option value="net_7">Net 7</option><option value="net_15">Net 15</option><option value="net_30">Net 30</option><option value="custom">Custom</option></select></label>
          <label className="ds-field-label">Due date<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={pending || paymentTerms !== "custom"} className="ds-field disabled:opacity-45" /></label>
          <label className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={taxExempt} onChange={(e) => setTaxExempt(e.target.checked)} disabled={taxLocked || pending} className="h-4 w-4" />Customer tax exempt</label>
        </div>
        <label className="ds-field-label">Tax-exempt note<input value={taxExemptNote} onChange={(e) => setTaxExemptNote(e.target.value)} maxLength={500} disabled={taxLocked || pending || !taxExempt} placeholder="Certificate / exemption note" className="ds-field disabled:opacity-45" /></label>
        {taxLocked ? <p className="text-xs text-amber-100">Tax is locked once finalized. Use Edit for parts, prices or down payment. Paid invoices need a credit or refund.</p> : null}
        <button type="button" disabled={pending} onClick={() => void run(async () => { const result = await updateInvoiceBillingSettingsAction(props.invoiceId, { taxRate: Number(taxRate || 0), paymentTerms, dueDate: dueDate || null, taxExempt, taxExemptNote }); return result.ok ? { ok: true } : { ok: false, error: result.error }; }, "Billing settings saved.")} className={BTN}><ShieldCheck className="h-3.5 w-3.5" />Save billing settings</button>

        <div className="border-t border-[var(--ds-line)] pt-4">
          <p className="ds-label">Audited credit / refund</p>
          <div className="mt-2 grid gap-2 items-end md:grid-cols-[130px_130px_1fr_auto]"><select value={adjustmentType} onChange={(e) => setAdjustmentType(e.target.value as InvoiceAdjustmentType)} disabled={pending} className="ds-field"><option value="credit">Credit</option><option value="refund">Refund</option></select><input type="number" min="0.01" step="0.01" value={adjustmentAmount} onChange={(e) => setAdjustmentAmount(e.target.value)} placeholder="$ amount" className="ds-field" /><input value={adjustmentReason} onChange={(e) => setAdjustmentReason(e.target.value)} maxLength={1000} placeholder="Reason / authorization note" className="ds-field" /><button type="button" disabled={pending || !adjustmentAmount || adjustmentReason.trim().length < 2} onClick={() => void run(async () => { const result = await recordInvoiceAdjustmentAction(props.invoiceId, adjustmentType, Number(adjustmentAmount), adjustmentReason); return result.ok ? { ok: true } : { ok: false, error: result.error }; }, `${adjustmentType === "credit" ? "Credit" : "Refund"} recorded.`)} className={AMBER}>Record</button></div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--ds-line)] pt-4">
          {props.status !== "void" && props.paymentStatus !== "paid" ? <button type="button" disabled={pending} onClick={() => void run(async () => { const result = await revokeEstimateAction(props.invoiceId); return result.ok ? { ok: true } : { ok: false, error: result.error }; }, "Invoice voided.")} className={RED}><RefreshCw className="h-3.5 w-3.5" />Void invoice</button> : null}
        </div>
      </div>
    </details> : null}
  </div>;
}
