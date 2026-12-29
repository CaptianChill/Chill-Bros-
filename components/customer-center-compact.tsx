"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ChevronDown, Mail, MapPin, MessageSquareText, Phone, Plus, Search, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { createCustomerIntakeAction } from "@/lib/chillbros/customer-intake";
import type { EquipmentRecord } from "@/lib/chillbros/equipment-queries";
import type { ActiveTechnician, DispatchJob } from "@/lib/chillbros/operations-queries";
import type { Customer } from "@/lib/chillbros/types";

const emptyIntake = () => ({ name: "", phone: "", email: "", address: "", intakeNotes: "", createServiceCall: false, assignedTechId: "", location: "", scheduledWindow: "", scope: "" });

export function CustomerCenterCompact({ customers, technicians, equipment, jobs }: { customers: Customer[]; technicians: ActiveTechnician[]; equipment: EquipmentRecord[]; jobs: DispatchJob[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyIntake());
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => customers.map((customer) => {
    const customerEquipment = equipment.filter((item) => item.customerId === customer.id);
    const customerJobs = jobs.filter((job) => job.customerId === customer.id);
    const openJobs = customerJobs.filter((job) => ["scheduled", "in_progress"].includes(job.status));
    const haystack = [customer.name, customer.phone, customer.email, customer.address, ...customerEquipment.flatMap((item) => [item.assetTag, item.manufacturer, item.model, item.serialNumber])].filter(Boolean).join(" ").toLowerCase();
    return { customer, customerEquipment, customerJobs, openJobs, haystack };
  }), [customers, equipment, jobs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? rows.filter((row) => row.haystack.includes(q)) : rows;
  }, [query, rows]);

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await createCustomerIntakeAction({ ...form, assignedTechId: form.assignedTechId || null });
      if (!result.ok) return setError(result.error);
      setForm(emptyIntake());
      setShowNew(false);
      router.refresh();
    });
  };

  return <div className="mx-auto max-w-5xl space-y-3">
    <div className="ds-card sticky top-[7.4rem] z-30 p-2.5 backdrop-blur-xl">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-[22px] h-4 w-4 text-[var(--cp-muted)]"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search" aria-label="Search customers" className="ds-field !pl-10"/></div>
        <button type="button" onClick={()=>setShowNew((v)=>!v)} className="ds-btn ds-btn-primary mt-1.5 shrink-0"><Plus className="h-4 w-4"/>New</button>
      </div>
      <p className="ds-muted mt-1.5 px-1 text-xs">{filtered.length} customers</p>
    </div>

    {showNew ? <section className="ds-card ds-card-pad">
      <div className="ds-section-head"><h2 className="ds-title flex items-center gap-2"><UserPlus className="h-4 w-4 text-[var(--cp-accent)]"/>New customer</h2><button type="button" onClick={()=>setShowNew(false)} aria-label="Close" className="ds-muted rounded-lg p-2.5"><X className="h-4 w-4"/></button></div>
      {error ? <p role="alert" className="mb-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-sm text-rose-200">{error}</p> : null}
      <div className="grid gap-x-2 sm:grid-cols-2">
        <input value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} placeholder="Customer / business name *" aria-label="Name" className="ds-field"/>
        <input value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} placeholder="Phone" aria-label="Phone" className="ds-field"/>
        <input value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})} placeholder="Email" aria-label="Email" className="ds-field"/>
        <input value={form.address} onChange={(e)=>setForm({...form,address:e.target.value})} placeholder="Address" aria-label="Address" className="ds-field"/>
      </div>
      <details className="mt-3 rounded-xl border border-[var(--ds-line)] px-3 py-1"><summary className="ds-link cursor-pointer">More / service call</summary><div className="space-y-2 pb-2"><textarea value={form.intakeNotes} onChange={(e)=>setForm({...form,intakeNotes:e.target.value})} rows={2} placeholder="Customer notes" aria-label="Customer notes" className="ds-field"/><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.createServiceCall} onChange={(e)=>setForm({...form,createServiceCall:e.target.checked})}/> Create service call now</label>{form.createServiceCall ? <div className="grid gap-x-2 sm:grid-cols-2"><select value={form.assignedTechId} onChange={(e)=>setForm({...form,assignedTechId:e.target.value})} aria-label="Technician" className="ds-field"><option value="">Unassigned</option>{technicians.map((tech)=><option key={tech.id} value={tech.id}>{tech.fullName}</option>)}</select><input value={form.scheduledWindow} onChange={(e)=>setForm({...form,scheduledWindow:e.target.value})} placeholder="Scheduled window" aria-label="Scheduled window" className="ds-field"/><input value={form.location} onChange={(e)=>setForm({...form,location:e.target.value})} placeholder="Job location (optional)" aria-label="Job location" className="ds-field sm:col-span-2"/><textarea value={form.scope} onChange={(e)=>setForm({...form,scope:e.target.value})} rows={2} placeholder="Complaint / scope" aria-label="Complaint" className="ds-field sm:col-span-2"/></div> : null}</div></details>
      <button type="button" disabled={pending || !form.name.trim()} onClick={save} className="ds-btn ds-btn-primary ds-btn-lg mt-3 w-full disabled:opacity-40">{pending ? "Saving..." : form.createServiceCall ? "Save & create service call" : "Save customer"}</button>
    </section> : null}

    <section className="grid gap-2 lg:grid-cols-2 lg:items-start">
      {filtered.length === 0 ? <p className="ds-empty col-span-full">No matches.</p> : filtered.map(({customer, customerEquipment, customerJobs, openJobs}) => <details key={customer.id} className="ds-card group">
        <summary className="flex min-h-[68px] cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <div className="ds-row-main"><p className="ds-row-title">{customer.name}</p><p className="ds-row-sub">{customer.phone || customer.email || customer.address || "No contact details"}</p><p className="ds-row-sub">{customerJobs.length} jobs · {customerEquipment.length} units</p></div>
          {openJobs.length ? <span className="ds-badge ds-badge-amber">{openJobs.length} open</span> : null}
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--cp-muted)] transition group-open:rotate-180"/>
        </summary>
        <div className="border-t border-[var(--ds-line)] px-4 py-3">
          {customer.phone || customer.email || customer.address ? <div className="grid grid-cols-4 gap-2 [&>a]:flex-col [&>a]:!gap-1 [&>a]:!px-1 [&>a]:!text-xs">
            {customer.phone ? <><a href={`tel:${customer.phone}`} className="ds-btn"><Phone className="h-4 w-4"/>Call</a><a href={`sms:${customer.phone}`} className="ds-btn"><MessageSquareText className="h-4 w-4"/>Text</a></> : null}
            {customer.email ? <a href={`mailto:${customer.email}`} className="ds-btn"><Mail className="h-4 w-4"/>Email</a> : null}
            {customer.address ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(customer.address)}`} target="_blank" rel="noopener noreferrer" className="ds-btn"><MapPin className="h-4 w-4"/>Map</a> : null}
          </div> : null}
          <dl className="mt-3 space-y-1 text-sm"><div className="flex gap-2"><dt className="ds-label w-16 shrink-0 pt-1">Phone</dt><dd>{customer.phone || "—"}</dd></div><div className="flex gap-2"><dt className="ds-label w-16 shrink-0 pt-1">Email</dt><dd className="min-w-0 break-all">{customer.email || "—"}</dd></div><div className="flex gap-2"><dt className="ds-label w-16 shrink-0 pt-1">Address</dt><dd>{customer.address || "—"}</dd></div></dl>
          <Link href={`/customers/${customer.id}`} className="ds-btn ds-btn-primary mt-3 w-full">Open profile</Link>
          <div className="mt-2 grid grid-cols-3 gap-2 [&>a]:!px-1 [&>a]:!text-xs"><Link href={`/customers/${customer.id}#service-history`} className="ds-btn ds-btn-ghost">Jobs</Link><Link href={`/invoices?customer=${customer.id}`} className="ds-btn ds-btn-ghost">Documents</Link><Link href={`/customers/${customer.id}#equipment`} className="ds-btn ds-btn-ghost">Equipment</Link></div>
        </div>
      </details>)}
    </section>
  </div>;
}
