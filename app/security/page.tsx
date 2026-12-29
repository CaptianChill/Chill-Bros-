import { LockKeyhole, LogOut, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { SectionCard } from "@/components/section-card";
import { StatusPill } from "@/components/status-pill";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";

import { revokeOtherSessionsAction } from "./actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ revoked?: string; error?: string }> };

export default async function SecurityPage({ searchParams }: Props) {
  const profile = await getCurrentStaffProfile();
  if (!profile) redirect("/sign-in?next=%2Fsecurity");
  if (profile.role !== "manager") redirect("/");

  const params = await searchParams;

  return (
    <AppShell
      title="Security Center"
      highlight={
        <div className="space-y-3">
                    <StatusPill tone="emerald">Backend protections active</StatusPill>
          <StatusPill>Password + session access</StatusPill>
        </div>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard
          eyebrow="Protection layer"
          title="What remains active"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {["Login throttling", "Role authorization", "Private business data", "Browser hardening", "Supply-chain checks", "Protected workflows"].map((title) => (
              <article key={title} className="rounded-2xl border border-[#2d7dff]/25 bg-black/25 p-4">
                <div className="flex items-center gap-2 text-white"><ShieldCheck className="h-4 w-4 text-[#8ffafa]" /><h3 className="font-semibold">{title}</h3></div>
              </article>
            ))}
          </div>
        </SectionCard>

        <div className="grid gap-4">
          <SectionCard eyebrow="Account sessions" title="Revoke other sessions">
            {params.revoked === "1" ? <p className="mb-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/5 px-4 py-3 text-sm text-emerald-200">Other sessions revoked. This device stays signed in.</p> : null}
            {params.error ? <p className="mb-4 rounded-2xl border border-rose-500/30 bg-rose-500/5 px-4 py-3 text-sm text-rose-200">Could not revoke. Sign out, sign in, retry.</p> : null}
            <form action={revokeOtherSessionsAction}>
              <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-300/5 px-4 py-3 text-sm font-medium text-amber-100 transition hover:bg-amber-300/10">
                <LogOut className="h-4 w-4" /> Revoke other signed-in sessions
              </button>
            </form>
          </SectionCard>

          <SectionCard eyebrow="Authentication" title="Two-factor: off">
            <div className="flex gap-3 rounded-2xl border border-[#2d7dff]/25 bg-black/25 p-4">
              <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-[#8ffafa]" />
              <p className="text-sm text-zinc-300">Managers sign in with password.</p>
            </div>
          </SectionCard>
        </div>
      </div>
    </AppShell>
  );
}
