"use client";

import { useState } from "react";

const input = "ds-field";
const label = "ds-field-label";
const MAX_LINE_ITEMS = 20;

type PartOption = {
  id: string;
  name: string;
  partNumber?: string | null;
  stock: number;
  retailPrice: number;
  trackInventory: boolean;
};

type FeeOption = {
  id: string;
  label: string;
  amount: number;
};

type PriceBookOption = {
  code: string;
  category: string;
  title: string;
  currentValue: number;
};

type Props = {
  parts: PartOption[];
  fees: FeeOption[];
  priceBook: PriceBookOption[];
};

function usd(value: number) {
  return Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function LineItemsEditor({ parts, fees, priceBook }: Props) {
  const [rowIds, setRowIds] = useState<number[]>([0]);
  const [nextId, setNextId] = useState(1);
  const [previewSubtotal, setPreviewSubtotal] = useState(0);
  const [previewTaxable, setPreviewTaxable] = useState(0);

  function recalc(form: HTMLDivElement) {
    let subtotal = 0, taxable = 0;
    for (let i = 0; i < MAX_LINE_ITEMS; i++) {
      const qty = Number((form.querySelector(`[name="itemQty${i}"]`) as HTMLInputElement | null)?.value || 0);
      const price = Number((form.querySelector(`[name="itemPrice${i}"]`) as HTMLInputElement | null)?.value || 0);
      const amount = qty * price; subtotal += amount;
      if ((form.querySelector(`[name="itemTaxable${i}"]`) as HTMLInputElement | null)?.checked) taxable += amount;
    }
    setPreviewSubtotal(subtotal); setPreviewTaxable(taxable);
  }

  function addLine() {
    if (rowIds.length >= MAX_LINE_ITEMS) return;
    setRowIds((current) => [...current, nextId]);
    setNextId((current) => current + 1);
  }

  function removeLine(id: number) {
    setRowIds((current) => current.length > 1 ? current.filter((rowId) => rowId !== id) : current);
  }

  return <div className="mt-4 space-y-3" onInput={(e) => recalc(e.currentTarget)} onChange={(e) => recalc(e.currentTarget)}>
    {rowIds.map((rowId, i) => <div key={rowId} className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="ds-label">Item {i + 1}</div>
        {rowIds.length > 1 ? <button type="button" onClick={() => removeLine(rowId)} className="min-h-9 rounded-lg border border-rose-400/25 px-3 text-xs font-semibold text-rose-200">Remove</button> : null}
      </div>
      <label className={label}>From price book<select name={`itemPreset${i}`} defaultValue="" className={input}>
        <option value="">Manual entry</option>
        {parts.length ? <optgroup label="Inventory parts">{parts.map((part) => <option key={part.id} value={`part:${part.id}`}>{part.name}{part.partNumber ? ` · ${part.partNumber}` : ""}{part.trackInventory ? ` · ${part.stock} in stock` : ""} · {usd(part.retailPrice)}</option>)}</optgroup> : null}
        {fees.length ? <optgroup label="Service fees">{fees.map((fee) => <option key={fee.id} value={`fee:${fee.id}`}>{fee.label} · {usd(fee.amount)}</option>)}</optgroup> : null}
        {priceBook.length ? <optgroup label="Master price book">{priceBook.map((entry) => <option key={entry.code} value={`pb:${entry.code}`}>{entry.category} · {entry.title} · {usd(entry.currentValue)}</option>)}</optgroup> : null}
      </select></label>
      <div className="grid grid-cols-2 gap-x-2 sm:grid-cols-[1.5fr_90px_130px]">
        <input name={`itemLabel${i}`} placeholder="Item" aria-label="Item" className={`${input} col-span-2 sm:col-span-1`} />
        <input name={`itemQty${i}`} type="number" min="0" step="0.01" defaultValue="1" placeholder="Qty" aria-label="Quantity" className={input} />
        <input name={`itemPrice${i}`} type="number" min="0" step="0.01" placeholder="Price" aria-label="Price" className={input} />
      </div>
      <div className="grid gap-x-2 sm:grid-cols-[1fr_auto]">
        <input name={`itemDescription${i}`} placeholder="Description (optional)" aria-label="Description" className={input} />
        <label className="mt-1.5 flex min-h-12 items-center gap-2 rounded-xl border border-[var(--ds-line-strong)] px-3 text-sm"><input name={`itemTaxable${i}`} type="checkbox" /> Taxable</label>
      </div>
    </div>)}

    <div className="rounded-xl border border-[var(--ds-line-strong)] bg-[var(--cp-field)] p-3 text-sm tabular-nums"><div className="flex justify-between text-base font-bold"><span>Subtotal</span><span>{usd(previewSubtotal)}</span></div><div className="ds-muted mt-1 flex justify-between"><span>Taxable</span><span>{usd(previewTaxable)}</span></div></div>

    <button type="button" onClick={addLine} disabled={rowIds.length >= MAX_LINE_ITEMS} className="ds-btn w-full disabled:cursor-not-allowed disabled:opacity-40">
      + Add item
    </button>
  </div>;
}
