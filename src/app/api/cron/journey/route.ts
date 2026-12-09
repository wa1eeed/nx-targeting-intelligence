import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runDueJourney } from "@/lib/services/journey";
import { runDueTiktokPublishes } from "@/lib/services/tiktok";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Internal scheduler tick. The journey-worker container calls this every minute
 * with the shared CRON_SECRET. Executes due delayed/time-based journey steps.
 * Not a public endpoint — gated by the secret (and allow-listed in middleware).
 */
async function handle(req: Request) {
  if (!env.cronSecret) {
    return NextResponse.json({ ok: false, error: "cron_not_configured" }, { status: 503 });
  }
  const provided = req.headers.get("x-cron-secret") || new URL(req.url).searchParams.get("secret");
  if (provided !== env.cronSecret) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await runDueJourney();
    const social = await runDueTiktokPublishes().catch(() => ({ published: 0, failed: 0 }));
    return NextResponse.json({ ok: true, ...result, social });
  } catch (e) {
    const message = e instanceof Error ? e.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
