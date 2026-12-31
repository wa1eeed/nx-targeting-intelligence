import { prisma } from "@/lib/prisma";
import { NOT_TEST_COMPANY } from "./test-data";
import { evaluateSaudiTriggers } from "@/lib/growth";
import { createChannelTask } from "./channel-tasks";
import { createNotification } from "./notifications-center";
import { logActivity } from "./activity";
import { logOperation } from "./logger";

/** Saudi triggers — owner scope 2026-12-29: NO live commercial-registry or
 *  tender data source is built or needed. Rules evaluate ONLY facts already
 *  stored in iSales (company trigger fields), entered manually, or delivered
 *  by the signed incoming webhook. Every rule and event carries its source
 *  explicitly (existing | manual | webhook) for the UI to display. */

export const TRIGGER_SOURCES = ["existing", "manual", "webhook"] as const;
export type TriggerSource = (typeof TRIGGER_SOURCES)[number];
export const TRIGGER_SOURCE_LABEL: Record<TriggerSource, string> = {
  existing: "بيانات موجودة في المنصة",
  manual: "إدخال يدوي",
  webhook: "Webhook وارد",
};
export const TRIGGER_KINDS = ["cr_expiry", "license_expiry", "tender_match", "new_branch"] as const;

/** Source adapter seam: where trigger facts come from. The stored-facts
 *  adapter is the real one; manual/webhook facts land in the same company
 *  fields (tagged by source on the rule/event), so evaluation is uniform. */
export interface TriggerSourceAdapter {
  source: TriggerSource;
  loadCompanyFacts(): Promise<any[]>;
}
export const storedFactsAdapter: TriggerSourceAdapter = {
  source: "existing",
  async loadCompanyFacts() {
    return prisma.company.findMany({
      where: {
        archived: false,
        ...NOT_TEST_COMPANY,
        OR: [
          { commercialRegExpiresAt: { not: null } },
          { licenseExpiresAt: { not: null } },
          { tenderMatches: { gt: 0 } },
          { newBranchAt: { not: null } },
        ],
      },
      select: {
        id: true, nameAr: true, nameEn: true,
        commercialRegExpiresAt: true, licenseExpiresAt: true, tenderMatches: true, newBranchAt: true,
      },
      take: 2000,
    }).catch(() => []);
  },
};

export async function createTriggerRule(input: {
  name: string; kind: string; source?: TriggerSource; withinDays?: number;
  action?: "task" | "opportunity"; intervalHours?: number; enabled?: boolean;
}) {
  if (!input.name?.trim()) return { ok: false as const, error: "اسم القاعدة مطلوب" };
  if (!TRIGGER_KINDS.includes(input.kind as any)) return { ok: false as const, error: "نوع المحفز غير معروف" };
  const source = TRIGGER_SOURCES.includes(input.source as any) ? input.source! : "existing";
  const rule = await prisma.triggerRule.create({
    data: {
      name: input.name.trim(), kind: input.kind, source,
      withinDays: Math.max(1, Math.min(365, input.withinDays ?? 60)),
      action: input.action === "opportunity" ? "opportunity" : "task",
      intervalHours: Math.max(1, Math.min(24 * 30, input.intervalHours ?? 24)),
      enabled: input.enabled !== false, nextEvaluateAt: new Date(),
    },
  });
  return { ok: true as const, rule: { ...rule, sourceLabel: TRIGGER_SOURCE_LABEL[source] } };
}

export async function listTriggerRules() {
  const rules = await prisma.triggerRule.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { events: true } } } });
  return rules.map((r) => ({ ...r, sourceLabel: TRIGGER_SOURCE_LABEL[r.source as TriggerSource] ?? r.source }));
}

export async function updateTriggerRule(id: string, patch: Record<string, any>) {
  const allowed = ["name", "kind", "source", "withinDays", "action", "intervalHours", "enabled"];
  const data: any = {};
  for (const k of allowed) if (patch[k] !== undefined) data[k] = patch[k];
  if (data.source && !TRIGGER_SOURCES.includes(data.source)) return { ok: false as const, error: "مصدر المحفز لازم يكون existing أو manual أو webhook" };
  const rule = await prisma.triggerRule.update({ where: { id }, data }).catch(() => null);
  return rule ? { ok: true as const, rule } : { ok: false as const, error: "القاعدة غير موجودة" };
}

export async function deleteTriggerRule(id: string) {
  const res = await prisma.triggerRule.deleteMany({ where: { id } });
  return { ok: res.count > 0 };
}

/** Manual fact entry: owner records a trigger fact on a company (source=manual). */
export async function recordManualTriggerFact(companyId: string, fact: {
  commercialRegExpiresAt?: string | null; licenseExpiresAt?: string | null;
  tenderMatches?: number; newBranchAt?: string | null;
}) {
  const data: any = {};
  if (fact.commercialRegExpiresAt !== undefined) data.commercialRegExpiresAt = fact.commercialRegExpiresAt ? new Date(fact.commercialRegExpiresAt) : null;
  if (fact.licenseExpiresAt !== undefined) data.licenseExpiresAt = fact.licenseExpiresAt ? new Date(fact.licenseExpiresAt) : null;
  if (fact.tenderMatches !== undefined) data.tenderMatches = Math.max(0, Math.floor(fact.tenderMatches));
  if (fact.newBranchAt !== undefined) data.newBranchAt = fact.newBranchAt ? new Date(fact.newBranchAt) : null;
  const company = await prisma.company.update({ where: { id: companyId }, data }).catch(() => null);
  if (!company) return { ok: false as const, error: "العميل المحتمل غير موجود" };
  await logActivity({ type: "update", summary: "حقيقة محفز أُدخلت يدوياً (المصدر: إدخال يدوي)", companyId, source: "ui", meta: { triggerSource: "manual", fact } }).catch(() => {});
  return { ok: true as const, source: "manual" as const };
}

/** Evaluate one rule over stored facts; create deduped events and convert
 *  each to a task or opportunity per the rule action. */
export async function evaluateTriggerRule(ruleId: string, now = new Date(), adapter: TriggerSourceAdapter = storedFactsAdapter) {
  const rule = await prisma.triggerRule.findUnique({ where: { id: ruleId } });
  if (!rule || !rule.enabled) return { ok: false as const, error: "القاعدة غير موجودة أو موقوفة", created: 0 };
  const companies = await adapter.loadCompanyFacts();
  let created = 0;
  for (const company of companies) {
    const hits = evaluateSaudiTriggers(company, now, rule.withinDays).filter((t) => t.kind === rule.kind);
    for (const hit of hits) {
      const bucket = now.toISOString().slice(0, 10);
      const dedupeKey = `trigger:${rule.id}:${company.id}:${hit.kind}:${bucket}`;
      const existing = await prisma.triggerEvent.findUnique({ where: { dedupeKey } }).catch(() => null);
      if (existing) continue;
      const event = await prisma.triggerEvent.create({
        data: { ruleId: rule.id, companyId: company.id, kind: hit.kind, label: hit.label, source: rule.source, dedupeKey },
      }).catch(() => null);
      if (!event) continue;
      created++;
      const name = company.nameAr || company.nameEn || "عميل محتمل";
      let taskId: string | null = null;
      let opportunityId: string | null = null;
      if (rule.action === "opportunity") {
        const need = `محفز: ${hit.label}`;
        const dupe = await prisma.opportunity.findFirst({ where: { companyId: company.id, need, status: { notIn: ["Won", "Lost"] } }, select: { id: true } }).catch(() => null);
        if (dupe) opportunityId = dupe.id;
        else {
          const opp = await prisma.opportunity.create({
            data: { companyId: company.id, need, targetingReason: `${hit.label} — المصدر: ${TRIGGER_SOURCE_LABEL[rule.source as TriggerSource] ?? rule.source}`, status: "New", priority: "High", followupAt: now },
          }).catch(() => null);
          opportunityId = opp?.id ?? null;
        }
      } else {
        const t = await createChannelTask({
          channel: "trigger",
          title: `محفز ${name}: ${hit.label}`,
          instructions: `${hit.label} عند ${name}. المصدر: ${TRIGGER_SOURCE_LABEL[rule.source as TriggerSource] ?? rule.source}. تواصل اليوم واربط عرضك بهذا التوقيت.`,
          dueAt: now, companyId: company.id, dedupeKey: `trigger-task:${event.id}`,
        }).catch(() => null);
        taskId = t?.task?.id ?? null;
      }
      await prisma.triggerEvent.update({
        where: { id: event.id },
        data: { status: "converted", taskId, opportunityId },
      }).catch(() => {});
      await createNotification({
        kind: "trigger", title: `محفز: ${name}`,
        body: `${hit.label} — المصدر: ${TRIGGER_SOURCE_LABEL[rule.source as TriggerSource] ?? rule.source}`,
        href: `/companies/${company.id}`, companyId: company.id, opportunityId,
        dedupeKey: `trigger-notif:${event.id}`,
      }).catch(() => {});
      await logActivity({ type: "followup", summary: `محفز سعودي: ${hit.label} (المصدر: ${rule.source})`, companyId: company.id, opportunityId: opportunityId ?? undefined, source: "system", meta: { triggerSource: rule.source, kind: hit.kind } }).catch(() => {});
    }
  }
  await prisma.triggerRule.update({
    where: { id: rule.id },
    data: { lastEvaluatedAt: now, nextEvaluateAt: new Date(now.getTime() + rule.intervalHours * 3600000) },
  }).catch(() => {});
  await logOperation({ tool: "triggers.evaluate", source: "system", summary: `قاعدة «${rule.name}» (${rule.source}): ${created} محفز جديد` }).catch(() => {});
  return { ok: true as const, created, source: rule.source };
}

/** Cron entry: evaluate every due enabled rule. */
export async function evaluateDueTriggerRules(now = new Date()) {
  const rules = await prisma.triggerRule.findMany({
    where: { enabled: true, OR: [{ nextEvaluateAt: null }, { nextEvaluateAt: { lte: now } }] },
    select: { id: true }, take: 50,
  }).catch(() => []);
  let created = 0;
  for (const r of rules) {
    const res = await evaluateTriggerRule(r.id, now).catch(() => ({ created: 0 }));
    created += res.created ?? 0;
  }
  return { rules: rules.length, created };
}

export async function listTriggerEvents(opts: { status?: string; companyId?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.status) where.status = opts.status;
  if (opts.companyId) where.companyId = opts.companyId;
  const rows = await prisma.triggerEvent.findMany({ where, orderBy: { createdAt: "desc" }, take: Math.min(opts.take ?? 100, 200) });
  return rows.map((r) => ({ ...r, sourceLabel: TRIGGER_SOURCE_LABEL[r.source as TriggerSource] ?? r.source }));
}

export async function dismissTriggerEvent(id: string) {
  const res = await prisma.triggerEvent.updateMany({ where: { id, status: { in: ["new", "converted"] } }, data: { status: "dismissed" } });
  return { ok: res.count > 0 };
}
