"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarCheck, CheckCircle2 } from "lucide-react";

import { bookServiceAction, type BookingInput } from "@/lib/chillbros/autopilot/booking-actions";

export type SlotOption = { date: string; dayLabel: string; window: string; timeLabel: string };

// "!" because the platform theme styles inputs and buttons outside Tailwind's layers.
const field = "mt-1.5 min-h-[50px]! w-full rounded-xl! border-[#2c4a72]! bg-[#061226]! px-4 py-3 text-base text-white! outline-none placeholder:text-[#7590b2]! focus:border-[#8fd0ff]! focus:ring-2 focus:ring-[#3d9bff]/35";
const label = "text-sm font-semibold text-[#a9c6ea]";
const legend = "flex items-center gap-2.5 text-base font-bold uppercase tracking-[0.1em] text-white";
const stepDot = "inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1668e8] text-sm";
const idle = "border-[#2c4a72] bg-[#061226] text-white hover:border-[#8fd0ff]";
const chosen = "border-[#8fd0ff] bg-[#1668e8] text-white shadow-[0_6px_18px_rgba(22,104,232,0.45)]";

const SERVICES: { value: string; label: string }[] = [
  { value: "hvac_r", label: "Heating & AC" },
  { value: "refrigeration", label: "Walk-in / refrigeration" },
  { value: "ice_machine", label: "Ice machine" },
  { value: "kitchen_equipment", label: "Kitchen equipment" },
  { value: "exhaust_hood", label: "Vent hood cleaning" },
  { value: "maintenance", label: "Maintenance / tune-up" },
  { value: "other", label: "Something else" },
];

export function BookingForm({ slots, prefill, refParam, feeNote, hoodActive }: {
  slots: SlotOption[];
  prefill: { name?: string; email?: string; phone?: string; address?: string; problem?: string; propertyType?: "residential" | "commercial" };
  refParam: BookingInput["ref"];
  feeNote: string | null;
  hoodActive: boolean;
}) {
  const days = useMemo(() => {
    const map = new Map<string, { date: string; dayLabel: string; slots: SlotOption[] }>();
    for (const s of slots) {
      const d = map.get(s.date) ?? { date: s.date, dayLabel: s.dayLabel, slots: [] };
      d.slots.push(s);
      map.set(s.date, d);
    }
    return [...map.values()];
  }, [slots]);

  const [day, setDay] = useState(days[0]?.date ?? "");
  const [picked, setPicked] = useState("");
  const [propertyType, setPropertyType] = useState<"residential" | "commercial">(prefill.propertyType ?? "residential");
  const [serviceLine, setServiceLine] = useState("hvac_r");
  const [name, setName] = useState(prefill.name ?? "");
  const [phone, setPhone] = useState(prefill.phone ?? "");
  const [email, setEmail] = useState(prefill.email ?? "");
  const [address, setAddress] = useState(prefill.address ?? "");
  const [problem, setProblem] = useState(prefill.problem ?? "");
  const [website, setWebsite] = useState("");
  // A signed-in customer's details are already known: show them compactly instead of a form.
  const knownContact = Boolean(prefill.name && prefill.phone && prefill.address);
  const [editContact, setEditContact] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ window: string; jobNumber: string | null } | null>(null);
  const [pending, startTransition] = useTransition();

  const services = SERVICES.filter((s) => hoodActive || s.value !== "exhaust_hood");
  const daySlots = days.find((d) => d.date === day)?.slots ?? [];

  if (done) {
    return (
      <div className="text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-[#6fe3a6]" aria-hidden="true" />
        <h2 className="mt-3 text-3xl! font-bold!">You&apos;re booked</h2>
        <p className="mt-2 text-lg font-semibold text-white">{done.window}</p>
        {done.jobNumber ? <p className="mt-1 text-sm text-[#a9c6ea]">Confirmation {done.jobNumber}</p> : null}
        <p className="mt-4 text-[15px] text-[#a9c6ea]">We&apos;ll call if anything changes. {email ? "Confirmation email on the way." : ""}</p>
      </div>
    );
  }

  if (!days.length) {
    return <p className="text-base text-[#dcecff]">Fully booked. Call or text <a href="tel:+12108161372" className="font-bold text-[#8fd0ff]! underline">(210) 816-1372</a>.</p>;
  }

  const submit = () => {
    if (!picked) { setError("Pick a time."); return; }
    setError(null);
    startTransition(async () => {
      const result = await bookServiceAction({ window: picked, name, phone, email, address, propertyType, serviceLine, problem, ref: refParam, website });
      if (!result.ok) { setError(result.error); return; }
      setDone({ window: result.data.window, jobNumber: result.data.jobNumber });
    });
  };

  return (
    <form className="space-y-6" noValidate onSubmit={(e) => { e.preventDefault(); if (!pending) submit(); }}>
      <fieldset className="min-w-0">
        <legend className={legend}><span className={stepDot} aria-hidden="true">1</span>Day</legend>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {days.map((d) => (
            <button key={d.date} type="button" aria-pressed={day === d.date} onClick={() => { setDay(d.date); setPicked(""); }}
              className={`min-h-[56px] min-w-[88px] shrink-0 rounded-xl border px-3 py-2 text-center transition ${day === d.date ? chosen : idle}`}>
              <span className="block text-[15px] font-bold">{d.dayLabel}</span>
              <span className="block text-xs opacity-75">{d.slots.length} open</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className={legend}><span className={stepDot} aria-hidden="true">2</span>Arrival window</legend>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {daySlots.map((s) => (
            <button key={s.window} type="button" aria-pressed={picked === s.window} onClick={() => { setPicked(s.window); setError(null); }}
              className={`min-h-[48px] rounded-xl border px-1 py-3 text-[15px]! font-bold! transition ${picked === s.window ? chosen : idle}`}>
              {s.timeLabel}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="min-w-0 space-y-4">
        <legend className={`${legend} mb-3`}><span className={stepDot} aria-hidden="true">3</span>Job</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["residential", "commercial"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={propertyType === t} onClick={() => setPropertyType(t)}
              className={`min-h-[48px] rounded-xl border py-2.5 text-[15px]! font-bold! transition ${propertyType === t ? chosen : idle}`}>{t === "residential" ? "Home" : "Business"}</button>
          ))}
        </div>
        <label className="block"><span className={label}>Service</span>
          <select value={serviceLine} onChange={(e) => setServiceLine(e.target.value)} className={field}>
            {services.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <label className="block"><span className={label}>What&apos;s going on?</span>
          <textarea value={problem} onChange={(e) => setProblem(e.target.value)} rows={3} maxLength={2000} placeholder="AC blowing warm air" className={`${field} resize-y`} />
        </label>
        {knownContact && !editContact ? (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-[#2c4a72] bg-[#061226] px-4 py-3">
            <p className="min-w-0 text-[15px] text-white"><span className="block font-semibold">{name}</span><span className="block truncate text-[#a9c6ea]">{phone}{email ? ` · ${email}` : ""}</span><span className="block truncate text-[#a9c6ea]">{address}</span></p>
            <button type="button" onClick={() => setEditContact(true)} className="min-h-[36px] shrink-0 text-sm! font-semibold! text-[#8fd0ff]">Change</button>
          </div>
        ) : <>
        <label className="block"><span className={label}>{propertyType === "commercial" ? "Business name and contact" : "Your name"}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoComplete="name" className={field} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className={label}>Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="(210) 555-0123" className={field} />
          </label>
          <label className="block"><span className={label}>Email <span className="font-normal">(optional)</span></span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className={field} />
          </label>
        </div>
        <label className="block"><span className={label}>Service address</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} autoComplete="street-address" placeholder="Street, city" className={field} />
        </label>
        </>}
        <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
      </fieldset>

      {feeNote ? <p className="rounded-xl border border-[#3d9bff]/40 bg-[#1668e8]/15 px-4 py-3 text-sm font-medium text-[#dcecff]">{feeNote}</p> : null}
      {error ? <p role="alert" className="text-sm font-semibold text-[#ff9d9d]">{error}</p> : null}
      <button type="submit" disabled={pending} className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(180deg,#2f86ff,#1560da)] text-xl! font-bold! text-white shadow-[0_10px_30px_rgba(22,104,232,0.45)] transition hover:brightness-110 disabled:opacity-60">
        <CalendarCheck className="h-5 w-5" aria-hidden="true" />{pending ? "Booking…" : "Book this time"}
      </button>
    </form>
  );
}
