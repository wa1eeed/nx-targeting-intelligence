import { NextResponse } from "next/server";
import { confirmSubscription } from "@/lib/services/subscribers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Double opt-in confirmation link target: GET ?token=… */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const res = await confirmSubscription(token);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
