import { NextResponse } from "next/server";

import { relaySquareCall } from "@/lib/chillbros/square-relay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The owner's other apps (BookedUp, SA Fix List) create checkouts and check
// payments in this app's Square account through here. See lib/chillbros/square-relay.ts.
export async function POST(request: Request) {
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "bad_json" }, { status: 400 }); }
  try {
    const result = await relaySquareCall(request.headers.get("authorization"), input);
    return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[square-relay] failed", error instanceof Error ? error.name : "error");
    return NextResponse.json({ error: "square_unreachable" }, { status: 502 });
  }
}
