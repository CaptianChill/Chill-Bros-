import Link from "next/link";
import { redirect } from "next/navigation";
import { CreditCard, HandCoins, WalletCards } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { getInvoiceCenterData } from "@/lib/chillbros/billing-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
import { recordDownPaymentAction, recordFullPaymentAction } from "@/app/payments/actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string; invoice?: string; success?: string; error?: string }> };
const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });

const METHODS = [
  ["cash", "Cash"],
  ["check", "Check"],
  ["ach", "ACH / Bank Transfer"],
  ["cash_app", "Cash App"],
  ["venmo", "Venmo"],
  ["zelle", "Zelle"],
  ["apple_pay", "Apple Pay"],
  ["card", "Credit / Debit Card"],
] as const;

const DOWN_PAYMENT_METHODS = [...METHODS, ["chime", "Chime"] as const];

export default async function PaymentsPage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile) redirect("/sign-in?next=%2Fpayments");
  if (!["manager", "office"].includes(profile.role)) redirect("/");

  const params = await searchParams;
  const tab = params.tab === "down" ? "down" : "full";
  const { rows } = await getInvoiceCenterData();
  const approved = rows.filter((row) => row.status === "approved");
  const unpaid = approved.filter((row) => row.paymentStatus !== "paid");
  const needsDownPayment = approved.filter((row) => row.downPaymentAmount > 0 && row.downPaymentStatus !== "paid");

  const tabLink = (value: string) => `/payments?tab=${value}`;
  const tabClass = (value: string) => `ds-btn ${tab === value ? "ds-btn-primary" : "ds-btn-ghost"}`;

  return <AppShell title="Payments">
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Link href={tabLink("full")} aria-current={tab === "full" ? "page" : undefined} className={tabClass("full")}><WalletCards className="h-4 w-4" />Full ({unpaid.length})</Link>
        <Link href={tabLink("down")} aria-current={tab === "down" ? "page" : undefined} className={tabClass("down")}><HandCoins className="h-4 w-4" />Down ({needsDownPayment.length})</Link>
      </div>

      {params.error ? <p role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{params.error}</p> : null}
      {params.success ? <p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{params.success}</p> : null}

      {tab === "full" ? <FullPaymentTab rows={approved} selectedId={params.invoice} /> : <DownPaymentTab rows={needsDownPayment} selectedId={params.invoice} />}
    </div>
  </AppShell>;
}

// Who owes what, big and colour-coded.
function AmountHeader({ title, sub, amount, badge, tone }: { title: string; sub: string; amount: string; badge: string; tone: "green" | "amber" }) {
  return <div className="mb-4 flex items-start justify-between gap-3">
    <div className="min-w-0"><h2 className="ds-title">{title}</h2><p className="ds-muted mt-1 text-sm">{sub}</p></div>
    <div className="shrink-0 text-right"><p className="text-3xl font-bold tabular-nums">{amount}</p><span className={`ds-badge ds-badge-${tone}`}>{badge}</span></div>
  </div>;
}

function FullPaymentTab({ rows, selectedId }: { rows: Awaited<ReturnType<typeof getInvoiceCenterData>>["rows"]; selectedId?: string }) {
  const selected = rows.find((row) => row.id === selectedId) ?? rows.find((row) => row.paymentStatus !== "paid") ?? rows[0] ?? null;

  return <>
    <form action="/payments" method="get" className="grid gap-2 sm:grid-cols-[1fr_auto]">
      <select name="invoice" aria-label="Select invoice" defaultValue={selected?.id ?? ""} className="ds-field">
        <option value="">Choose invoice</option>
        {rows.map((row) => <option key={row.id} value={row.id}>{row.invoiceNumber} • {row.customerName} • {money(row.total)} • {row.paymentStatus === "paid" ? "PAID" : "UNPAID"}</option>)}
      </select>
      <button type="submit" className="ds-btn mt-1.5">Load invoice</button>
    </form>

    {!selected ? <p className="ds-empty">No approved invoices yet.</p> : selected.paymentStatus === "paid" ? (
      <section className="ds-card ds-card-pad" style={{ borderLeft: "4px solid var(--cp-success)" }}>
        <AmountHeader title={selected.customerName} sub={selected.invoiceNumber} amount={money(selected.total)} badge="Paid" tone="green" />
        <div className="grid grid-cols-2 gap-2"><Link href={`/portal/${selected.portalToken}/receipt`} target="_blank" className="ds-btn ds-btn-primary">Open receipt</Link><Link href={`/portal/${selected.portalToken}`} target="_blank" className="ds-btn">Open invoice</Link></div>
      </section>
    ) : (
      <section className="ds-card ds-card-pad" style={{ borderLeft: "4px solid var(--cp-warning)" }}>
        <AmountHeader title={selected.customerName} sub={selected.invoiceNumber} amount={money(selected.total)} badge="Unpaid" tone="amber" />
        <form action={recordFullPaymentAction} className="space-y-3">
          <input type="hidden" name="invoiceId" value={selected.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="ds-field-label">Payment method<select required name="method" defaultValue="card" className="ds-field">{METHODS.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="ds-field-label">Paid date / time<input name="paidAt" type="datetime-local" className="ds-field" /></label>
            <label className="ds-field-label">Payer name<input name="payerName" placeholder="Customer or business" className="ds-field" /></label>
            <label className="ds-field-label">Confirmation / check #<input name="reference" placeholder="Optional" className="ds-field" /></label>
            <label className="ds-field-label">Card last 4 only<input name="cardLast4" inputMode="numeric" maxLength={4} placeholder="1234" className="ds-field" /></label>
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-5 text-amber-100"><CreditCard className="mb-1 h-4 w-4" />Never enter a full card number, CVV, routing number or bank account number. Record confirmation details only.</p>
          </div>
          <label className="ds-field-label">Payment notes<textarea name="notes" rows={3} placeholder="Internal only" className="ds-field" /></label>
          <button type="submit" className="ds-btn ds-btn-primary ds-btn-lg w-full">Record full payment & generate receipt</button>
        </form>
      </section>
    )}
  </>;
}

function DownPaymentTab({ rows, selectedId }: { rows: Awaited<ReturnType<typeof getInvoiceCenterData>>["rows"]; selectedId?: string }) {
  const selected = rows.find((row) => row.id === selectedId) ?? rows[0] ?? null;

  return <>
    {rows.length === 0 ? <p className="ds-empty">No down payments due.</p> : <form action="/payments" method="get" className="grid gap-2 sm:grid-cols-[1fr_auto]">
      <input type="hidden" name="tab" value="down" />
      <select name="invoice" aria-label="Select quote" defaultValue={selected?.id ?? ""} className="ds-field">
        <option value="">Choose quote</option>
        {rows.map((row) => <option key={row.id} value={row.id}>{row.invoiceNumber} • {row.customerName} • Down payment {money(row.downPaymentAmount)}{row.downPaymentStatus === "pending_manual_review" ? " • customer selected a method" : ""}</option>)}
      </select>
      <button type="submit" className="ds-btn mt-1.5">Load quote</button>
    </form>}

    {selected ? <section className="ds-card ds-card-pad" style={{ borderLeft: "4px solid var(--cp-warning)" }}>
      <AmountHeader title={selected.customerName} sub={`${selected.invoiceNumber}${selected.downPaymentStatus === "pending_manual_review" ? " • customer selected a method" : ""}`} amount={money(selected.downPaymentAmount)} badge="Down payment due" tone="amber" />
      <form action={recordDownPaymentAction} className="space-y-3">
        <input type="hidden" name="invoiceId" value={selected.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="ds-field-label">Payment method<select required name="method" defaultValue="card" className="ds-field">{DOWN_PAYMENT_METHODS.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="ds-field-label">Paid date / time<input name="paidAt" type="datetime-local" className="ds-field" /></label>
          <label className="ds-field-label sm:col-span-2">Confirmation / transaction #<input name="reference" placeholder="Optional" className="ds-field" /></label>
        </div>
        <button type="submit" className="ds-btn ds-btn-primary ds-btn-lg w-full">Record down payment</button>
      </form>
      <p className="ds-muted mt-3 text-xs">Comes off the final total. No receipt until the final payment.</p>
    </section> : null}
  </>;
}
