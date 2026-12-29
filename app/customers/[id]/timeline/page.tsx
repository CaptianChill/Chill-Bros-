import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { CustomerUnifiedTimeline } from "@/components/customer-unified-timeline";
import { SectionCard } from "@/components/section-card";
import { getCustomerProfile } from "@/lib/chillbros/customer-profile";
import { getCurrentStaffProfile } from "@/lib/supabase/auth-server";
export const dynamic="force-dynamic";
export default async function CustomerTimelinePage({params}:{params:Promise<{id:string}>}){const [{id},profile]=await Promise.all([params,getCurrentStaffProfile()]);if(!profile||!["manager","office"].includes(profile.role))redirect("/");const data=await getCustomerProfile(id);if(!data)notFound();return <AppShell title={`${data.customer.name} · Timeline`}><div className="space-y-4"><Link href={`/customers/${id}`} className="ds-btn ds-btn-ghost">← Profile</Link><SectionCard title="Timeline"><CustomerUnifiedTimeline data={data}/></SectionCard></div></AppShell>}