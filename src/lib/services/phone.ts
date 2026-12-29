import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/secret-box";
import { createChannelTask } from "./channel-tasks";
import { logActivity } from "./activity";

/** Phone provider adapter (swappable). No real provider is connected:
 *  demo mode logs calls and simulates the connection test; live mode is the
 *  seam a Saudi cloud-PBX plugs into later (owner blueprint: SIP line to be
 *  provided). CallLog lives on the company/opportunity timeline with
 *  outcome, follow-up task, and optional transcript/summary. */

export interface PhoneProviderAdapter {
  provider: string;
  testConnection(): Promise<{ ok: boolean; mode: string; detail: string }>;
  /** Place a call through the provider. Demo never dials. */
  placeCall(input: { to: string; companyId?: string; opportunityId?: string }): Promise<{ ok: boolean; externalId?: string; error?: string }>;
}

export const demoPhoneProvider: PhoneProviderAdapter = {
  provider: "demo",
  async testConnection() {
    return { ok: true, mode: "demo", detail: "وضع تجريبي — تسجيل مكالمات ومتابعة بدون مزود هاتف فعلي" };
  },
  async placeCall() {
    return { ok: false, error: "demo_mode: الوضع التجريبي ما يتصل — اتصل بنفسك وسجّل النتيجة هنا" };
  },
};

export function livePhoneProvider(config: Record<string, any>): PhoneProviderAdapter {
  const configured = !!(config?.apiKey || config?.sipUsername);
  return {
    provider: "live",
    async testConnection() {
      return configured
        ? { ok: false, mode: "live", detail: "بيانات المزود موجودة لكن الربط الفعلي غير مكتمل بعد — التسجيل اليدوي يعمل" }
        : { ok: false, mode: "live", detail: "ما فيه بيانات مزود هاتف — الوضع التجريبي يعمل بدون حساب" };
    },
    async placeCall() {
      return { ok: false, error: "phone_provider_not_wired: مزود الهاتف الحي غير موصول بعد" };
    },
  };
}

export async function getPhoneProvider(): Promise<PhoneProviderAdapter> {
  const cfg = await prisma.connectorConfig.findUnique({ where: { provider: "phone" } }).catch(() => null);
  if (cfg?.enabled && cfg.mode === "live") return livePhoneProvider(decryptJson(cfg.configEncrypted));
  return demoPhoneProvider;
}

export async function testPhoneProvider() {
  return (await getPhoneProvider()).testConnection();
}

export const CALL_OUTCOMES = ["interested", "meeting_booked", "callback", "not_now", "not_interested", "other"] as const;
export const CALL_OUTCOME_LABEL: Record<string, string> = {
  interested: "مهتم", meeting_booked: "حجز اجتماعاً", callback: "طلب معاودة الاتصال",
  not_now: "التوقيت غير مناسب", not_interested: "غير مهتم", other: "أخرى",
};

/** Log a call on the timeline. Outcome callback/not_now creates a follow-up
 *  channel task; interested/meeting creates a same-day next-step task. */
export async function logCall(input: {
  phone: string; companyId?: string | null; opportunityId?: string | null; contactId?: string | null;
  direction?: "outbound" | "inbound"; status?: string; outcome?: string;
  startedAt?: Date; durationSec?: number; transcript?: string; summary?: string; nextAction?: string;
  followupAt?: Date;
}) {
  if (!input.phone?.trim()) return { ok: false as const, error: "رقم الهاتف مطلوب" };
  const provider = await getPhoneProvider();
  const call = await prisma.callLog.create({
    data: {
      phone: input.phone.trim(), companyId: input.companyId ?? null,
      opportunityId: input.opportunityId ?? null, contactId: input.contactId ?? null,
      direction: input.direction ?? "outbound",
      status: input.status ?? "completed", outcome: input.outcome ?? null,
      startedAt: input.startedAt ?? new Date(),
      endedAt: input.durationSec ? new Date((input.startedAt ?? new Date()).getTime() + input.durationSec * 1000) : null,
      durationSec: input.durationSec ?? null,
      transcript: input.transcript?.slice(0, 20000) || null,
      summary: input.summary?.slice(0, 2000) || null,
      nextAction: input.nextAction?.slice(0, 500) || null,
      provider: provider.provider,
    },
  });
  const outcomeLabel = input.outcome ? CALL_OUTCOME_LABEL[input.outcome] ?? input.outcome : null;
  await logActivity({
    type: "followup",
    summary: `مكالمة ${input.direction === "inbound" ? "واردة" : "صادرة"} ${call.phone}${outcomeLabel ? ` — ${outcomeLabel}` : ""}${input.summary ? `: ${input.summary.slice(0, 120)}` : ""}`,
    companyId: input.companyId ?? undefined, opportunityId: input.opportunityId ?? undefined,
    source: "ui", meta: { callLogId: call.id, outcome: input.outcome ?? null },
  }).catch(() => {});
  let followupTaskId: string | null = null;
  if (input.outcome && ["callback", "not_now", "interested", "meeting_booked"].includes(input.outcome)) {
    const due = input.followupAt ?? new Date(Date.now() + (input.outcome === "not_now" ? 30 : 1) * 86400000);
    const t = await createChannelTask({
      channel: "call",
      title: `متابعة مكالمة: ${outcomeLabel} — ${call.phone}`,
      instructions: input.nextAction || `تابِع بعد المكالمة (${outcomeLabel}).${input.summary ? `\nملخص المكالمة: ${input.summary}` : ""}`,
      dueAt: due, companyId: input.companyId ?? null, opportunityId: input.opportunityId ?? null,
      dedupeKey: `call-followup:${call.id}`,
    }).catch(() => null);
    followupTaskId = t?.task?.id ?? null;
  }
  return { ok: true as const, call, followupTaskId };
}

export async function updateCallLog(id: string, patch: { outcome?: string; status?: string; transcript?: string; summary?: string; nextAction?: string; durationSec?: number }) {
  const data: any = {};
  for (const k of ["outcome", "status", "transcript", "summary", "nextAction", "durationSec"] as const) {
    if (patch[k] !== undefined) data[k] = patch[k];
  }
  const call = await prisma.callLog.update({ where: { id }, data }).catch(() => null);
  return call ? { ok: true as const, call } : { ok: false as const, error: "غير موجود" };
}

export async function listCallLogs(opts: { companyId?: string; opportunityId?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.companyId) where.companyId = opts.companyId;
  if (opts.opportunityId) where.opportunityId = opts.opportunityId;
  const rows = await prisma.callLog.findMany({ where, orderBy: { startedAt: "desc" }, take: Math.min(opts.take ?? 50, 100) });
  return rows.map((r) => ({ ...r, outcomeLabel: r.outcome ? CALL_OUTCOME_LABEL[r.outcome] ?? r.outcome : null }));
}
