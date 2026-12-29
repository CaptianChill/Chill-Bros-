import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { EquipmentAdmin } from "@/components/equipment-admin";
import { SectionCard } from "@/components/section-card";
import { getEquipment } from "@/lib/chillbros/equipment-queries";
import { getCustomers } from "@/lib/chillbros/queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";

export default async function EquipmentPage() {
  const profile = await getCurrentStaffProfile();
  if (!profile || !["manager", "office", "technician"].includes(profile.role)) redirect("/");
  const [customers, equipment] = await Promise.all([getCustomers(), getEquipment()]);
  return <AppShell title="Equipment">
    <div className="space-y-4">
      <SectionCard title={`${equipment.length} units · ${customers.length} customers`}>
        {equipment.length === 0 ? <p className="ds-empty">No equipment yet.</p> : <div className="ds-list">{equipment.map((asset) => <Link key={asset.id} href={`/equipment/${asset.id}`} className="ds-row"><div className="ds-row-main"><p className="ds-row-title">{[asset.manufacturer, asset.model].filter(Boolean).join(" ") || asset.equipmentType}</p><p className="ds-row-sub">{asset.customerName} · {asset.equipmentType}</p><p className="ds-row-sub">S/N {asset.serialNumber ?? "not recorded"}</p></div>{asset.assetTag ? <span className="ds-badge ds-badge-gray">{asset.assetTag}</span> : null}<span aria-hidden="true" className="ds-muted">›</span></Link>)}</div>}
      </SectionCard>
      <SectionCard title="Add / edit equipment"><EquipmentAdmin customers={customers} equipment={equipment} canDelete={profile.role === "manager"} /></SectionCard>
    </div>
  </AppShell>;
}
