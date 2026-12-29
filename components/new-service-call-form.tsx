"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Save, Sparkles } from "lucide-react";

import { createEquipmentLinkedJobAction } from "@/lib/chillbros/equipment-job-intake";
import { createCustomerAction } from "@/lib/chillbros/operations";
import { createEquipmentAction } from "@/lib/chillbros/equipment";
import { partsProHref } from "@/lib/chillbros/parts-pro";
import { displayTime } from "@/lib/chillbros/schedule-window";
import { AddressAutocomplete } from "@/components/address-autocomplete";

type CustomerOption = { id: string; name: string; address: string | null };
type UnitOption = { id: string; customerId: string; label: string };
type TechOption = { id: string; fullName: string };

// Every half hour of the day (the schedule screen allowed all 24 hours, so
// after-hours and emergency calls can still be booked here).
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const field = "ds-field";
const labelClass = "ds-field-label";
// One-tap time windows. They only fill the Start and End fields.
const WINDOWS = [["08:00", "10:00"], ["10:00", "12:00"], ["13:00", "15:00"], ["15:00", "17:00"]] as const;

function StepTitle({ step, title }: { step: number; title: string }) {
  return (
    <h2 className="ds-title flex items-center gap-2.5 py-1.5">
      <span aria-hidden="true" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--cp-action)] text-sm font-bold text-white">{step}</span>
      {title}
    </h2>
  );
}

// New service call in one screen: customer (or a new one), unit, complaint,
// technician and time. Uses the existing equipment-linked intake action, then
// opens the new job so parts can be added right away. This is the only form
// that starts a service call: Schedule and Dispatch link here with prefill.
export function NewServiceCallForm({ customers, units, technicians, today, initialCustomerId, initialEquipmentId, initialTechId, initialDate, returnTo }: {
  customers: CustomerOption[];
  units: UnitOption[];
  technicians: TechOption[];
  today: string;
  initialCustomerId?: string;
  initialEquipmentId?: string;
  initialTechId?: string;
  initialDate?: string;
  /** "schedule" sends the office back to that week's calendar after saving. */
  returnTo?: "schedule";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // One id per open form: a double tap or retry saves the call only once.
  const [submissionId] = useState(() => crypto.randomUUID());

  const [newCustomer, setNewCustomer] = useState(false);
  const [customerId, setCustomerId] = useState(initialCustomerId ?? "");
  const [customer, setCustomer] = useState({ name: "", phone: "", email: "", address: "" });
  const [equipmentId, setEquipmentId] = useState(initialEquipmentId ?? "");
  const [addEquipment, setAddEquipment] = useState(false);
  const [equipment, setEquipment] = useState({ equipmentType: "", manufacturer: "", model: "", serialNumber: "", refrigerant: "" });
  const [location, setLocation] = useState("");
  const [scope, setScope] = useState("");
  const [approved, setApproved] = useState(false);
  const [techId, setTechId] = useState(initialTechId ?? "");
  const [scheduleNow, setScheduleNow] = useState(true);
  const [date, setDate] = useState(initialDate ?? today);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("11:00");

  const customerUnits = useMemo(() => units.filter((unit) => unit.customerId === customerId), [units, customerId]);
  const selectedCustomer = customers.find((c) => c.id === customerId);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Which button was tapped: save and go to Open work, or save and add parts.
    const addParts = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "parts";
    setError(null);
    if (!newCustomer && !customerId) return setError("Choose a customer.");
    if (newCustomer && !customer.name.trim()) return setError("Enter the new customer's name.");
    if (!scope.trim()) return setError("Describe the complaint or the repair to do.");
    if (scheduleNow && (!date || end <= start)) return setError("Choose a date and an end time after the start time.");

    startTransition(async () => {
      let id = customerId;
      if (newCustomer) {
        const created = await createCustomerAction({ name: customer.name, phone: customer.phone, email: customer.email, address: customer.address });
        if (!created.ok) return setError(created.error);
        id = created.data.customerId;
      }
      let unitId = newCustomer ? "" : equipmentId;
      if (addEquipment) {
        if (!equipment.equipmentType.trim()) return setError("Enter the equipment type.");
        const createdUnit = await createEquipmentAction({
          customerId: id,
          equipmentType: equipment.equipmentType,
          manufacturer: equipment.manufacturer,
          model: equipment.model,
          serialNumber: equipment.serialNumber,
          refrigerant: equipment.refrigerant,
        });
        if (!createdUnit.ok) return setError(createdUnit.error);
        unitId = createdUnit.data.equipmentId;
      }
      const fullScope = approved ? `${scope.trim()}\nRepair approved verbally by customer.` : scope.trim();
      const result = await createEquipmentLinkedJobAction({
        customerId: id,
        equipmentId: unitId || null,
        assignedTechId: techId || null,
        location: location.trim() || (newCustomer ? customer.address : ""),
        scope: fullScope,
        scheduledWindow: scheduleNow ? `${date} ${start}-${end} CT` : undefined,
        submissionId,
      });
      if (!result.ok) return setError(result.error);
      const warning = result.warning ? `&warning=${encodeURIComponent(result.warning)}` : "";
      if (addParts) return router.push(`/jobs/${result.jobId}?success=${encodeURIComponent(`Service call saved. Add parts below.${result.warning ? ` ${result.warning}` : ""}`)}#parts`);
      if (returnTo === "schedule") return router.push(`/schedule?week=${scheduleNow ? date : today}&success=${encodeURIComponent("Call saved to the calendar.")}${warning}`);
      router.push(`/work?saved=${encodeURIComponent(result.jobId)}${warning}`);
    });
  };

  return (
    // data-fab-stack hides the floating "New call" button so it can't cover Save.
    <form onSubmit={submit} className="space-y-4" data-no-draft data-fab-stack>
      <section className="ds-card ds-card-pad space-y-3">
        <div className="flex items-center justify-between gap-3">
          <StepTitle step={1} title="Customer" />
          <button type="button" onClick={() => setNewCustomer((value) => !value)} className="ds-btn">
            {newCustomer ? "Pick existing" : "+ New"}
          </button>
        </div>
        {newCustomer ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>Name<input required value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} className={field} /></label>
            <label className={labelClass}>Phone<input type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} className={field} /></label>
            <label className={labelClass}>Email<input type="email" value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} className={field} /></label>
            <label className={labelClass}>Address<AddressAutocomplete value={customer.address} onChange={(address) => setCustomer({ ...customer, address })} placeholder="Service address" className={field} /></label>
          </div>
        ) : (
          <>
            <label className={labelClass}>
              Customer
              <select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setEquipmentId(""); }} className={field}>
                <option value="">Choose customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            {customerId ? (
              <>
                <label className={labelClass}>
                  Unit
                  <select value={equipmentId} onChange={(e) => { setEquipmentId(e.target.value); setAddEquipment(false); }} className={field}>
                    <option value="">{customerUnits.length ? "Choose unit" : "No saved units"}</option>
                    {customerUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}
                  </select>
                </label>
                <button type="button" onClick={() => { setAddEquipment((value) => !value); setEquipmentId(""); }} className="ds-btn w-full">{addEquipment ? "Use saved unit" : "+ Add unit"}</button>
              </>
            ) : null}
          </>
        )}
        {(addEquipment || newCustomer) ? <div className="rounded-xl border border-[var(--ds-line)] p-3">
          <p className="ds-label">Equipment</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>Type<input value={equipment.equipmentType} onChange={(e) => setEquipment({ ...equipment, equipmentType: e.target.value })} placeholder="Walk-in, RTU, ice machine" className={field} /></label>
            <label className={labelClass}>Manufacturer<input value={equipment.manufacturer} onChange={(e) => setEquipment({ ...equipment, manufacturer: e.target.value })} className={field} /></label>
            <label className={labelClass}>Model<input value={equipment.model} onChange={(e) => setEquipment({ ...equipment, model: e.target.value })} className={field} /></label>
            <label className={labelClass}>Serial number<input value={equipment.serialNumber} onChange={(e) => setEquipment({ ...equipment, serialNumber: e.target.value })} className={field} /></label>
            <label className={labelClass}>Refrigerant<input value={equipment.refrigerant} onChange={(e) => setEquipment({ ...equipment, refrigerant: e.target.value })} placeholder="R-404A, R-410A" className={field} /></label>
          </div>
        </div> : null}
        <label className={labelClass}>
          Service address
          <AddressAutocomplete value={location} onChange={setLocation} placeholder={selectedCustomer?.address ? `Uses ${selectedCustomer.address}` : "Service address"} className={field} />
        </label>
      </section>

      <section className="ds-card ds-card-pad space-y-3">
        <StepTitle step={2} title="Problem" />
        <label className={labelClass}>
          Complaint or repair
          <textarea required rows={4} value={scope} onChange={(e) => setScope(e.target.value)} className={field} />
        </label>
        <label className="flex min-h-12 items-center gap-3 rounded-xl border border-[var(--ds-line-strong)] bg-[var(--cp-field)] px-3 font-semibold">
          <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="h-6 w-6 accent-[var(--cp-action)]" />
          Approved verbally
        </label>
        <Link href={partsProHref({ details: scope })} target="_blank" rel="noopener" className="ds-link">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Find part #
        </Link>
      </section>

      <section className="ds-card ds-card-pad space-y-3">
        <StepTitle step={3} title="When & who" />
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="When">
          {[true, false].map((value) => (
            <button key={String(value)} type="button" role="radio" aria-checked={scheduleNow === value} onClick={() => setScheduleNow(value)} className={`ds-btn ds-btn-lg ${scheduleNow === value ? "ds-btn-primary" : ""}`}>
              {value ? "Schedule" : "Later"}
            </button>
          ))}
        </div>
        {scheduleNow ? (
          <div className="grid grid-cols-2 gap-3">
            <label className={`${labelClass} col-span-2`}>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
            <div role="group" aria-label="Time window" className="col-span-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WINDOWS.map(([from, to]) => {
                const on = start === from && end === to;
                return (
                  <button key={from} type="button" aria-pressed={on} onClick={() => { setStart(from); setEnd(to); }} className={`ds-btn ds-btn-lg ${on ? "ds-btn-primary" : ""}`}>
                    {displayTime(from).replace(":00", "")} – {displayTime(to).replace(":00", "")}
                  </button>
                );
              })}
            </div>
            <label className={labelClass}>Start<select value={start} onChange={(e) => setStart(e.target.value)} className={field}>{TIMES.map((t) => <option key={t} value={t}>{displayTime(t)}</option>)}</select></label>
            <label className={labelClass}>End<select value={end} onChange={(e) => setEnd(e.target.value)} className={field}>{TIMES.map((t) => <option key={t} value={t}>{displayTime(t)}</option>)}</select></label>
          </div>
        ) : null}
        <label className={labelClass}>
          Technician
          <select value={techId} onChange={(e) => setTechId(e.target.value)} className={field}>
            <option value="">Unassigned</option>
            {technicians.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>
        </label>
      </section>

      {error ? <p role="alert" className="ds-card ds-card-pad text-sm font-semibold">{error}</p> : null}
      <button type="submit" name="next" value="save" disabled={pending} className="ds-btn ds-btn-primary ds-btn-lg w-full">
        <Save className="h-5 w-5" aria-hidden="true" />
        {pending ? "Saving…" : "Save call"}
      </button>
      <button type="submit" name="next" value="parts" disabled={pending} className="ds-btn ds-btn-lg w-full">
        Save &amp; add parts
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </form>
  );
}
