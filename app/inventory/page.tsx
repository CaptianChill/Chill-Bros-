import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { InventoryAdmin } from "@/components/inventory-admin";
import { SectionCard } from "@/components/section-card";
import { StatusPill } from "@/components/status-pill";
import { getFeeSettings, getPartsCatalog, getPriceBookEntries } from "@/lib/chillbros/queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const profile = await getCurrentStaffProfile();
  if (!profile || profile.role !== "manager") redirect("/");
  const [partsCatalog, feeSettings, priceBook] = await Promise.all([getPartsCatalog(), getFeeSettings(), getPriceBookEntries()]);
  const lowStock = partsCatalog.filter((part) => part.stock < 5).length;
  return (
    <AppShell
      title="Parts & Price Book"
      highlight={<div className="space-y-3"><p className="text-3xl font-semibold text-white">{partsCatalog.length} parts</p><StatusPill tone={lowStock > 0 ? "amber" : "emerald"}>{lowStock} low stock</StatusPill><StatusPill>{priceBook.length} price-book items</StatusPill><StatusPill>{feeSettings.length} fee presets</StatusPill></div>}
    >
      <SectionCard eyebrow="Manager price book" title="Parts, pricing & service fees">
        <InventoryAdmin parts={partsCatalog} fees={feeSettings} priceBook={priceBook} />
      </SectionCard>
    </AppShell>
  );
}
