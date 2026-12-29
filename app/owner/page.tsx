import Link from "next/link";
import { Archive, BarChart3, Rocket, Clock3, CreditCard, FileText, GraduationCap, Package, Radar, ScanLine, ShieldCheck, SlidersHorizontal, Wallet, type LucideIcon } from "lucide-react";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ManagerUserPanel } from "@/components/manager-user-panel";
import { SectionCard } from "@/components/section-card";
import { getStaffAccounts } from "@/lib/chillbros/queries";
import { getFieldNoteInboxCounts } from "@/lib/chillbros/field-notes-queries";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";

const OWNER_EMAIL = "chillprostx@gmail.com";

type OwnerTool = { href: string; title: string; icon: LucideIcon };

// Daily screens (customers, schedule, invoices, payments) are already in the
// main menu, so they are not repeated here. Owner Access holds only what the
// owner needs occasionally, grouped so nothing is hunted for.
const ownerToolGroups: { title: string; tools: OwnerTool[] }[] = [
  {
    title: "Run the business",
    tools: [
      { href: "/owner/autopilot", title: "Lead Autopilot", icon: Rocket },
      { href: "/owner/invoices", title: "Sent invoices", icon: Archive },
      { href: "/owner/lead-business", title: "Lead business", icon: Archive },
      { href: "/reports", title: "Reports", icon: BarChart3 },
      { href: "/manager", title: "Manager controls", icon: SlidersHorizontal },
      { href: "/inventory", title: "Parts, price book & fees", icon: Package },
      { href: "/payroll", title: "Payroll & piece pay", icon: Wallet },
      { href: "/timesheet", title: "Clock & timesheets", icon: Clock3 },
      { href: "/revenue-radar/opportunities", title: "Sales pipeline & closeout", icon: Radar },
    ],
  },
  {
    title: "Settings",
    tools: [
      { href: "/settings/payments", title: "Payments & email", icon: CreditCard },
      { href: "/security", title: "Security", icon: ShieldCheck },
    ],
  },
  {
    title: "Extras",
    tools: [
      { href: "/training", title: "Training & Chill Bro Bible", icon: GraduationCap },
      { href: "/create", title: "Document Desk", icon: FileText },
      { href: "/scan-send", title: "Scan & Send", icon: ScanLine },
    ],
  },
];

export default async function OwnerAccessPage() {
  const profile = await getCurrentStaffProfile();
  const isOwner = profile?.role === "manager" && profile.email.trim().toLowerCase() === OWNER_EMAIL;

  if (!isOwner) redirect("/");

  const [accounts, fieldNoteCounts] = await Promise.all([getStaffAccounts(), getFieldNoteInboxCounts().catch(() => null)]);

  return (
    <AppShell title="Owner">
      <div className="space-y-4">
        <SectionCard title="Field Notes">
          {!fieldNoteCounts ? <p role="alert">Field Notes did not load. Open the inbox to retry.</p> : null}
          <Link href="/owner/field-notes" className="grid grid-cols-3 gap-2">
            {([["New", fieldNoteCounts?.new, "#3894ff"], ["Needs review", fieldNoteCounts?.needsReview, "#ffbe46"], ["Approved", fieldNoteCounts?.approved, "#34d38a"]] as const).map(([label, count, color]) => <div key={label} className="ds-step" style={{ "--ds-step": color } as React.CSSProperties}><p className="ds-step-value">{count ?? "—"}</p><p className="ds-muted text-xs">{label}</p></div>)}
          </Link>
        </SectionCard>

        {ownerToolGroups.map((group) => (
          <SectionCard key={group.title} title={group.title}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {group.tools.map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="ds-card flex min-h-24 flex-col items-center justify-center gap-2 p-3 text-center"
                >
                  <tool.icon className="h-6 w-6 text-[var(--cp-accent)]" aria-hidden="true" />
                  <span className="text-sm font-semibold leading-tight">{tool.title}</span>
                </Link>
              ))}
            </div>
          </SectionCard>
        ))}

        <SectionCard title="Employee logins">
          <ManagerUserPanel accounts={accounts} canManageCredentials />
        </SectionCard>
      </div>
    </AppShell>
  );
}
