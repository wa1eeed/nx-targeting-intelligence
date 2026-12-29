import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { evaluateSaudiTriggers, type SaudiTrigger } from "@/lib/growth";
export { verifyWebhookSignature, callLink, whatsappLink } from "@/lib/growth";
import { logOperation } from "./logger";

/**
 * Signed incoming webhook intake (2026-12-29). Saudi-trigger facts arrive
 * here (source=webhook), from manual entry, or already exist in iSales —
 * owner scope: no live commercial-registry/tender data source is built or
 * needed. WhatsApp sending lives in whatsapp-provider.ts (Meta Cloud API
 * primary, manual by default).
 */

export type IncomingEvent = {
  type: "saudi_trigger" | "call_completed" | "whatsapp_reply" | "crm_update";
  companyId?: string;
  commercialRegExpiresAt?: string;
  licenseExpiresAt?: string;
  tenderMatches?: number;
  newBranchAt?: string;
  summary?: string;
  transcript?: string;
};

/** Apply a verified incoming event: store Saudi-trigger facts on the company
 *  analysis trail and log call/WhatsApp outcomes to the timeline. */
export async function applyIncomingEvent(ev: IncomingEvent): Promise<{ ok: boolean; triggers?: SaudiTrigger[]; source: "webhook" }> {
  // Store trigger facts on the company so TriggerRule evaluation (source=
  // webhook) sees them; the source is explicit in logs/activity/contracts.
  if (ev.companyId && ev.type === "saudi_trigger") {
    const data: any = {};
    if (ev.commercialRegExpiresAt) data.commercialRegExpiresAt = new Date(ev.commercialRegExpiresAt);
    if (ev.licenseExpiresAt) data.licenseExpiresAt = new Date(ev.licenseExpiresAt);
    if (typeof ev.tenderMatches === "number") data.tenderMatches = Math.max(0, Math.floor(ev.tenderMatches));
    if (ev.newBranchAt) data.newBranchAt = new Date(ev.newBranchAt);
    if (Object.keys(data).length) {
      await prisma.company.update({ where: { id: ev.companyId }, data }).catch(() => null);
    }
  }
  if (ev.type === "call_completed" && ev.companyId) {
    const { logCall } = await import("./phone");
    await logCall({
      phone: (ev as any).phone || "unknown", companyId: ev.companyId,
      status: "completed", summary: ev.summary, transcript: ev.transcript,
      outcome: (ev as any).outcome,
    }).catch(() => null);
  }
  const triggers = evaluateSaudiTriggers(ev);
  await logOperation({
    tool: `webhook.incoming.${ev.type}`, source: "system",
    summary: ev.summary || triggers.map((t) => t.label).join("، ") || ev.type,
    detail: { companyId: ev.companyId ?? null, triggers, hasTranscript: !!ev.transcript },
  }).catch(() => {});
  if (ev.companyId && (ev.summary || ev.transcript || triggers.length)) {
    await prisma.activity.create({
      data: {
        type: "update",
        summary: (ev.summary || triggers.map((t) => t.label).join("، ")).slice(0, 500),
        companyId: ev.companyId, source: "system",
        meta: { webhook: ev.type, triggerSource: "webhook", triggers, transcript: ev.transcript?.slice(0, 4000) } as any,
      },
    }).catch(() => null);
  }
  return { ok: true, triggers, source: "webhook" };
}

// ---------------------------------------------------------- outgoing webhook
/** Fire-and-forget signed POST to a customer endpoint (CRM sync etc.). */
export async function dispatchOutgoingWebhook(url: string, secret: string, event: string, payload: unknown): Promise<boolean> {
  try {
    const body = JSON.stringify({ event, at: new Date().toISOString(), payload });
    const signature = secret ? createHmac("sha256", secret).update(body).digest("hex") : "";
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "iSales-Webhook/1.0", ...(signature ? { "X-iSales-Signature": `sha256=${signature}` } : {}) },
      body, signal: AbortSignal.timeout(8000), redirect: "manual",
    });
    return res.ok;
  } catch { return false; }
}

