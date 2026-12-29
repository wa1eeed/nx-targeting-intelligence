import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { evaluateSaudiTriggers, type SaudiTrigger } from "@/lib/growth";
export { verifyWebhookSignature, callLink, whatsappLink } from "@/lib/growth";
import { logOperation } from "./logger";

/**
 * Integration points for the partner-dependent features (2026-12-29).
 * What is built here: signed incoming webhooks, outgoing webhook dispatch,
 * Saudi-trigger evaluation over stored company data, and click-to-call links.
 * What is NOT built (documented deferred, needs a partner account):
 * Saudi telephony/9200 number + Arabic call transcription, WhatsApp BSP
 * sending, live registry/tender data feeds.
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
export async function applyIncomingEvent(ev: IncomingEvent): Promise<{ ok: boolean; triggers?: SaudiTrigger[] }> {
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
        meta: { webhook: ev.type, triggers, transcript: ev.transcript?.slice(0, 4000) } as any,
      },
    }).catch(() => null);
  }
  return { ok: true, triggers };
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

