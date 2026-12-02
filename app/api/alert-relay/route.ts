import { NextResponse } from "next/server";

import { alertRelayAuthorized, planAlert } from "@/lib/chillbros/alert-relay";
import { sendCompanyEmail } from "@/lib/chillbros/approval-notifications";
import { notifyOwner } from "@/lib/chillbros/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ownerEmail = () => String(process.env.COMPANY_MAIN_EMAIL || "chillprostx@gmail.com").trim();

// BookedUp sends owner and shop alerts through this app's Gmail sender and owner
// phone push. See lib/chillbros/alert-relay.ts.
export async function POST(request: Request) {
  if (!alertRelayAuthorized(request.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "bad_json" }, { status: 400 }); }
  const plan = planAlert(input);
  if (!plan.ok) return NextResponse.json({ error: plan.error }, { status: 400 });
  try {
    if (plan.push) await notifyOwner({ title: plan.push.title, message: plan.push.message, level: "important" });
    const result = await sendCompanyEmail(plan.to ?? ownerEmail(), plan.subject, plan.text, plan.html);
    const sent = Boolean(result?.sent);
    return NextResponse.json({ ok: sent, status: result?.status ?? "failed", pushed: Boolean(plan.push) }, { status: sent ? 200 : 502, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[alert-relay] failed", error instanceof Error ? error.name : "error");
    return NextResponse.json({ error: "send_failed" }, { status: 502 });
  }
}
