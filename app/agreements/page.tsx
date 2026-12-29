import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { SectionCard } from "@/components/section-card";
import { ServiceAgreementAdmin } from "@/components/service-agreement-admin";
import { ServicePlanSalesProposalBuilder } from "@/components/service-plan-sales-proposal-builder";
import { StatusPill } from "@/components/status-pill";
import { getCustomers } from "@/lib/chillbros/queries";
import { getServiceAgreements } from "@/lib/chillbros/service-agreement-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ customer?: string; plan?: string }> };

export default async function AgreementsPage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile || !["manager", "office"].includes(profile.role)) redirect("/");
  const [{ customer, plan }, customers, agreements] = await Promise.all([searchParams, getCustomers(), getServiceAgreements()]);
  const active = agreements.filter((a) => a.status === "active").length;
  const waiting = agreements.filter((a) => ["draft", "proposed", "accepted"].includes(a.status)).length;
  const monthly = agreements.filter((a) => a.status === "active").reduce((sum, a) => sum + a.monthlyTotal, 0);
  return <AppShell
    title="Service plans"
    highlight={<div className="space-y-3"><StatusPill tone="emerald">{active} active · {monthly.toLocaleString("en-US", { style: "currency", currency: "USD" })}/mo</StatusPill><StatusPill tone="amber">{waiting} open</StatusPill></div>}
  >
    <div className="space-y-5">
      <SectionCard eyebrow="Sales proposal" title="Package Plan Customizer">
        <ServicePlanSalesProposalBuilder customers={customers} initialCustomerId={customer} />
      </SectionCard>

      <SectionCard eyebrow="Monthly packages" title="Saved plans & advanced editor">
        <ServiceAgreementAdmin customers={customers} agreements={agreements} initialCustomerId={customer} focusPlanId={plan} />
      </SectionCard>
    </div>
  </AppShell>;
}
