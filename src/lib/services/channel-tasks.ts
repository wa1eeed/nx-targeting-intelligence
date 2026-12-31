import { prisma } from "@/lib/prisma";
import { logActivity } from "./activity";
import { whatsappLink, callLink, resolveHotContact } from "@/lib/growth";
import { testCompanyIds } from "./test-data";

/** Channel tasks: call / WhatsApp / LinkedIn steps as owner work with a due
 *  date and a full lifecycle. WhatsApp is MANUAL only (owner decision
 *  2026-12-29): ready text + wa.me link the owner sends himself — no BSP,
 *  no platform sending on these channels, ever. The channel adapter seam
 *  (channelActionLink) is where a future provider would plug in if asked. */

export const CHANNEL_TASK_CHANNELS = ["call", "whatsapp", "linkedin", "email_review", "meeting_reminder", "nurture", "trigger", "reply_followup", "number_search"] as const;
export type ChannelTaskChannel = (typeof CHANNEL_TASK_CHANNELS)[number];

export const CHANNEL_TASK_LABEL: Record<string, string> = {
  call: "مهمة اتصال", whatsapp: "واتساب (يدوي)", linkedin: "مهمة LinkedIn",
  email_review: "مراجعة بريد", meeting_reminder: "تذكير اجتماع",
  nurture: "تغذية مشترك", trigger: "محفز سعودي", reply_followup: "متابعة رد",
  number_search: "بحث عن رقم",
};

/** The one switch point for channel action links. WhatsApp/call return a
 *  manual link for the owner; nothing here sends. */
export function channelActionLink(channel: string, phone?: string | null, text?: string): string | null {
  if (channel === "whatsapp") return whatsappLink(phone, text);
  if (channel === "call") return callLink(phone);
  return null;
}

export async function createChannelTask(input: {
  channel: ChannelTaskChannel | string; title: string; instructions?: string;
  dueAt?: Date; companyId?: string | null; opportunityId?: string | null;
  campaignId?: string | null; stepId?: string | null; dedupeKey?: string;
  createdBy?: string;
}): Promise<{ created: boolean; task: any }> {
  if (input.dedupeKey) {
    const existing = await prisma.journeyTask.findUnique({ where: { dedupeKey: input.dedupeKey } }).catch(() => null);
    if (existing) return { created: false, task: existing };
  }
  try {
    const task = await prisma.journeyTask.create({
      data: {
        channel: input.channel, title: input.title.slice(0, 300),
        instructions: input.instructions ?? "", dueAt: input.dueAt ?? new Date(),
        companyId: input.companyId ?? null, opportunityId: input.opportunityId ?? null,
        campaignId: input.campaignId ?? null, stepId: input.stepId ?? null,
        dedupeKey: input.dedupeKey ?? null, createdBy: input.createdBy ?? "system",
      },
    });
    return { created: true, task };
  } catch {
    const existing = input.dedupeKey
      ? await prisma.journeyTask.findUnique({ where: { dedupeKey: input.dedupeKey } }).catch(() => null)
      : null;
    return { created: false, task: existing };
  }
}

/** Today's channel work: pending/snoozed-due tasks, most overdue first,
 *  enriched with the company phone + manual action link. */
export async function listChannelTasks(opts: {
  status?: string; channel?: string; dueBefore?: Date; companyId?: string; opportunityId?: string; take?: number;
  includeTest?: boolean;
} = {}) {
  const where: any = {};
  if (!opts.includeTest && !opts.companyId) {
    const testIds = await testCompanyIds();
    if (testIds.length) where.NOT = { companyId: { in: testIds } };
  }
  if (opts.status) where.status = opts.status;
  if (opts.channel) where.channel = opts.channel;
  if (opts.companyId) where.companyId = opts.companyId;
  if (opts.opportunityId) where.opportunityId = opts.opportunityId;
  if (opts.dueBefore) where.dueAt = { lte: opts.dueBefore };
  const rows = await prisma.journeyTask.findMany({
    where, orderBy: [{ dueAt: "asc" }, { createdAt: "asc" }], take: Math.min(opts.take ?? 100, 200),
  });
  const companyIds = [...new Set(rows.map((r) => r.companyId).filter(Boolean))] as string[];
  const companies = companyIds.length
    ? await prisma.company.findMany({
        where: { id: { in: companyIds } },
        select: { id: true, nameAr: true, nameEn: true, phone: true, mobile: true, whatsapp: true, whatsappLink: true, contactPhones: true, contacts: true },
      })
    : [];
  const byId = new Map(companies.map((c) => [c.id, c]));
  const now = Date.now();
  return rows.map((r) => {
    const company: any = r.companyId ? byId.get(r.companyId) : undefined;
    const contact = resolveHotContact(company, company?.contacts ?? []);
    const phone = contact.whatsapp || contact.phone || null;
    return {
      ...r,
      companyName: company?.nameAr || company?.nameEn || null,
      phone,
      contact,
      actionLink: channelActionLink(r.channel, phone, r.channel === "whatsapp" ? r.instructions : undefined),
      overdue: r.status === "pending" && r.dueAt.getTime() < now,
      label: CHANNEL_TASK_LABEL[r.channel] ?? r.channel,
    };
  });
}

export async function completeChannelTask(id: string, result?: string) {
  const res = await prisma.journeyTask.updateMany({
    where: { id, status: { in: ["pending", "snoozed"] } },
    data: { status: "done", completedAt: new Date(), result: result?.slice(0, 1000) ?? null, snoozedUntil: null },
  });
  if (res.count) {
    const t = await prisma.journeyTask.findUnique({ where: { id } });
    // Number-search completed and a number now exists → the call task that
    // was waiting behind it is created (dedupe per opportunity per day).
    if (t?.channel === "number_search" && t.companyId) {
      const company: any = await prisma.company.findUnique({
        where: { id: t.companyId }, include: { contacts: true },
      }).catch(() => null);
      const contact = resolveHotContact(company, company?.contacts ?? []);
      if (!contact.needsNumberSearch) {
        await createChannelTask({
          channel: "call",
          title: `اتصل: ${company?.nameAr || company?.nameEn || "عميل محتمل مهتم"} على ${contact.whatsapp || contact.phone}`,
          instructions: `لقينا الرقم (${contact.whatsapp || contact.phone}) — اتصل أو راسل واتساب اليوم واعرض مكالمة عرض قصيرة.`,
          companyId: t.companyId, opportunityId: t.opportunityId, campaignId: t.campaignId,
          dedupeKey: `hot-call-after-number:${t.opportunityId ?? t.companyId}:${new Date().toISOString().slice(0, 10)}`,
          createdBy: "system",
        }).catch(() => null);
      }
    }
    await logActivity({ type: "task", summary: `أُنجزت ${CHANNEL_TASK_LABEL[t?.channel ?? ""] ?? "مهمة"}: ${t?.title}${result ? ` — ${result.slice(0, 120)}` : ""}`,
      opportunityId: t?.opportunityId, companyId: t?.companyId, source: "ui" }).catch(() => {});
  }
  return { ok: res.count > 0 };
}

export async function snoozeChannelTask(id: string, until: Date) {
  if (until.getTime() <= Date.now()) return { ok: false, error: "وقت التأجيل لازم يكون في المستقبل" };
  const res = await prisma.journeyTask.updateMany({
    where: { id, status: { in: ["pending", "snoozed"] } },
    data: { status: "snoozed", snoozedUntil: until, dueAt: until },
  });
  return { ok: res.count > 0 };
}

export async function cancelChannelTask(id: string, reason?: string) {
  const res = await prisma.journeyTask.updateMany({
    where: { id, status: { in: ["pending", "snoozed"] } },
    data: { status: "cancelled", cancelledAt: new Date(), cancelReason: reason?.slice(0, 300) ?? null },
  });
  return { ok: res.count > 0 };
}

/** Unified stop rule: reply / bounce / booking / company stop cancels every
 *  pending channel task in scope. Returns how many were cancelled. */
export async function cancelChannelTasksFor(opts: {
  opportunityId?: string | null; companyId?: string | null; reason: string;
}): Promise<number> {
  const where: any = { status: { in: ["pending", "snoozed"] } };
  if (opts.companyId) where.companyId = opts.companyId;
  else if (opts.opportunityId) where.opportunityId = opts.opportunityId;
  else return 0;
  const res = await prisma.journeyTask.updateMany({
    where, data: { status: "cancelled", cancelledAt: new Date(), cancelReason: opts.reason.slice(0, 300) },
  }).catch(() => ({ count: 0 }));
  return res.count;
}

/** Wake snoozed tasks whose time came (called by the cron tick). */
export async function wakeSnoozedChannelTasks(now = new Date()): Promise<number> {
  const res = await prisma.journeyTask.updateMany({
    where: { status: "snoozed", snoozedUntil: { lte: now } },
    data: { status: "pending", snoozedUntil: null },
  }).catch(() => ({ count: 0 }));
  return res.count;
}
