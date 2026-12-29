import Link from "next/link";
import type { CustomerProfileData } from "@/lib/chillbros/customer-profile";

export function CustomerUnifiedTimeline({ data }: { data: CustomerProfileData }) {
  const events = [
    ...data.jobs.map(j=>({key:`job-${j.id}`,at:j.createdAt,title:`${j.jobNumber} · ${j.status.replace(/_/g," ")}`,detail:j.scope || j.location || "Service call",href:`/jobs/${j.id}`,kind:"Job",tone:j.status==="completed"||j.status==="paid"?"green":j.status==="cancelled"?"red":"blue"})),
    ...data.documents.map(d=>({key:`doc-${d.id}`,at:d.updatedAt,title:`${d.invoiceNumber} · ${d.status.replace(/_/g," ")}`,detail:d.paymentStatus.replace(/_/g," "),href:`/invoices?focus=${encodeURIComponent(d.id)}`,kind:"Billing",tone:d.paymentStatus==="paid"?"green":d.status==="void"?"gray":d.status==="approved"?"amber":"blue"})),
  ].sort((a,b)=>new Date(b.at).getTime()-new Date(a.at).getTime());
  return <div className="ds-list">{events.length ? events.map(e=><Link key={e.key} href={e.href} className="ds-row"><div className="ds-row-main"><p className="ds-row-title capitalize">{e.title}</p><p className="ds-row-sub">{e.detail}</p></div><div className="flex shrink-0 flex-col items-end gap-1"><span className={`ds-badge ds-badge-${e.tone}`}>{e.kind}</span><time className="ds-muted text-xs">{new Date(e.at).toLocaleDateString("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"2-digit"})}</time></div></Link>):<p className="ds-empty">No activity yet.</p>}</div>;
}
