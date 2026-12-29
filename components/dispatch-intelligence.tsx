import type { ActiveTechnician, DispatchJob } from "@/lib/chillbros/operations-queries";

export function DispatchIntelligence({ jobs, technicians }: { jobs:DispatchJob[]; technicians:ActiveTechnician[] }) {
  const active = jobs.filter(j=>!["paid","completed","cancelled"].includes(j.status));
  const unassigned = active.filter(j=>!j.assignedTechId);
  const workload = technicians.map(t=>({tech:t,count:active.filter(j=>j.assignedTechId===t.id).length})).sort((a,b)=>a.count-b.count || a.tech.fullName.localeCompare(b.tech.fullName));
  const best = workload[0];
  return <div className="grid gap-3 lg:grid-cols-2">
    <div className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-4">
      <p className="ds-label">Next assignment</p>
      {unassigned.length && best ? <>
        <p className="mt-2 text-lg font-semibold">{best.tech.fullName}</p>
        <p className="ds-muted text-sm">{best.count} active · check skill and drive time</p>
        <span className="ds-badge ds-badge-amber mt-3">{unassigned.length} unassigned</span>
      </> : <p className="ds-muted mt-2 text-sm">Nothing unassigned</p>}
    </div>
    <div className="rounded-xl border border-[var(--ds-line)] bg-[var(--cp-field)] p-4">
      <p className="ds-label">Workload</p>
      <div className="ds-list mt-1">{workload.map(({ tech, count }) => <div key={tech.id} className="ds-row"><span className="ds-row-main text-sm">{tech.fullName}</span><span className="ds-muted text-xs">{count} active</span></div>)}</div>
    </div>
  </div>;
}
