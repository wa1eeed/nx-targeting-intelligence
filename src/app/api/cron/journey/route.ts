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
    // Complete-growth housekeeping: due Saudi triggers (stored/manual/webhook
    // facts only), webhook retries, nurture step tasks, snoozed channel
    // tasks, deliverability threshold alert. None of these auto-send.
    const { evaluateDueTriggerRules } = await import("@/lib/services/triggers");
    const { processDueWebhookDeliveries } = await import("@/lib/services/webhooks-out");
    const { runDueNurture } = await import("@/lib/services/subscribers");
    const { wakeSnoozedChannelTasks } = await import("@/lib/services/channel-tasks");
    const { maybeAlertDeliverability } = await import("@/lib/services/deliverability-center");
    const growth = {
      triggers: await evaluateDueTriggerRules().catch(() => ({ rules: 0, created: 0 })),
      webhookRetries: await processDueWebhookDeliveries().catch(() => ({ retried: 0, delivered: 0 })),
      nurture: await runDueNurture().catch(() => ({ advanced: 0, completed: 0 })),
      channelTasksWoken: await wakeSnoozedChannelTasks().catch(() => 0),
      deliverabilityAlert: await maybeAlertDeliverability().catch(() => false),
    };
    return NextResponse.json({ ok: true, ...result, social, growth });
  } catch (e) {
    const message = e instanceof Error ? e.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
