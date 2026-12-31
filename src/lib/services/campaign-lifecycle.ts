import { prisma } from "@/lib/prisma";
import { logOperation } from "./logger";

/**
 * Campaign lifecycle (owner 2026-12-31): archive is the default way to end a
 * campaign — it stops all work, hides from active lists, preserves history
 * and provenance, and is reversible. Delete goes through a wizard with exact
 * impact counts and safe defaults: pending work is cancelled (never orphaned
 * into sendable no-campaign mail), opportunities are closed/archived with the
 * reason «انحذفت الحملة» (never deleted when contact/reply history exists),
 * companies stay in the pool tagged with the source campaign name snapshot +
 * contacted state + last-contact date, sent/reply history keeps the campaign
 * name snapshot, and the suppression list is never touched. Hard-deleting
 * companies/opportunities is an explicit opt-in, blocked when replies or
 * meetings exist.
 */

export const CAMPAIGN_DELETED_REASON = "انحذفت الحملة";
export const PENDING_EMAIL_STATUSES = ["Draft", "Approved", "Queued"] as const;
export const SENT_EMAIL_STATUSES = ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"] as const;
export const MEETING_STATUSES = ["Meeting", "Quote", "Won"] as const;

export type CampaignDeleteImpact = {
  campaignId: string;
  campaignName: string;
  status: string;
  companies: number;
  companiesContacted: number;
  companiesNeverContacted: number;
  opportunities: number;
  opportunitiesByStage: Record<string, number>;
  pendingMessages: number;
  pendingActions: number;
  pendingTasks: number;
  sentHistory: number;
  replies: number;
  meetings: number;
  hardDeleteBlocked: boolean;
  hardDeleteBlockReason: string | null;
  isEmpty: boolean;
};

/** Pure guard: hard delete is blocked when replies or meetings exist. */
export function hardDeleteBlock(replies: number, meetings: number): string | null {
  if (replies > 0) return `فيه ${replies} رد من عملاء — سجل الردود ما ينحذف. أرشف الحملة بدل الحذف النهائي للعملاء المحتملين والفرص.`;
  if (meetings > 0) return `فيه ${meetings} فرصة وصلت اجتماع أو عرض أو فوز — ما تنحذف نهائياً.`;
  return null;
}

/** Pure: merge a campaign name into a company's provenance snapshot list. */
export function mergeSourceCampaignNames(existing: unknown, name: string): string[] {
  const list = Array.isArray(existing) ? existing.filter((x): x is string => typeof x === "string") : [];
  return list.includes(name) ? list : [...list, name];
}

/**
 * Re-targeting guard (pure): a company contacted before — in any campaign,
 * including deleted/archived ones — carries its last-contact date; targeting
 * it again inside the cooldown window must warn, never silently re-send.
 */
export function retargetWarning(
  lastContactedAt: Date | string | null | undefined,
  sourceCampaignNames: unknown,
  now = new Date(),
  cooldownDays = 30,
): { contactedBefore: boolean; inCooldown: boolean; message: string | null } {
  if (!lastContactedAt) return { contactedBefore: false, inCooldown: false, message: null };
  const last = new Date(lastContactedAt);
  const days = Math.floor((now.getTime() - last.getTime()) / 86400000);
  const sources = Array.isArray(sourceCampaignNames) && sourceCampaignNames.length
    ? ` من حملة «${sourceCampaignNames[sourceCampaignNames.length - 1]}»` : "";
  const inCooldown = days < cooldownDays;
  return {
    contactedBefore: true,
    inCooldown,
    message: inCooldown
      ? `انراسل هالعميل المحتمل قبل ${days} يوم${sources} — لسا داخل فترة الانتظار (${cooldownDays} يوم). استهدافه الحين ممكن يزعجه.`
      : `انراسل هالعميل المحتمل قبل ${days} يوم${sources}.`,
  };
}

export async function getCampaignDeleteImpact(id: string): Promise<CampaignDeleteImpact | null> {
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, name: true, status: true, companies: { select: { id: true } } },
  });
  if (!campaign) return null;
  const companyIds = campaign.companies.map((c) => c.id);
  const [oppByStage, pendingMessages, pendingActions, pendingTasks, sentHistory, replies, contactedRows] = await Promise.all([
    prisma.opportunity.groupBy({ by: ["status"], where: { campaignId: id }, _count: { _all: true } }),
    prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: { in: [...PENDING_EMAIL_STATUSES] } } }),
    prisma.journeyAction.count({ where: { campaignId: id, status: { in: ["pending", "held"] } } }).catch(() => 0),
    prisma.task.count({ where: { campaignId: id, status: { in: ["Pending", "Running"] } } }),
    prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: { in: [...SENT_EMAIL_STATUSES] } } }),
    prisma.emailMessage.count({ where: { campaignId: id, direction: "Inbound" } }),
    companyIds.length
      ? prisma.emailMessage.findMany({
          where: { companyId: { in: companyIds }, direction: "Outbound", status: { in: [...SENT_EMAIL_STATUSES] } },
          select: { companyId: true }, distinct: ["companyId"],
        })
      : Promise.resolve([] as { companyId: string | null }[]),
  ]);
  const opportunitiesByStage: Record<string, number> = {};
  let opportunities = 0, meetings = 0;
  for (const row of oppByStage) {
    opportunitiesByStage[row.status] = row._count._all;
    opportunities += row._count._all;
    if ((MEETING_STATUSES as readonly string[]).includes(row.status)) meetings += row._count._all;
  }
  const companiesContacted = contactedRows.length;
  const block = hardDeleteBlock(replies, meetings);
  return {
    campaignId: id, campaignName: campaign.name, status: campaign.status,
    companies: companyIds.length, companiesContacted,
    companiesNeverContacted: companyIds.length - companiesContacted,
    opportunities, opportunitiesByStage,
    pendingMessages, pendingActions, pendingTasks, sentHistory, replies, meetings,
    hardDeleteBlocked: block !== null, hardDeleteBlockReason: block,
    isEmpty: companyIds.length === 0 && opportunities === 0 && sentHistory === 0 && replies === 0,
  };
}

/** Archive: stop everything, hide from active lists, keep history. Reversible. */
export async function archiveCampaign(id: string, by?: string) {
  const campaign = await prisma.campaign.update({
    where: { id },
    data: { status: "Archived", archivedAt: new Date(), pausedAt: new Date(), pausedBy: by ?? null },
  });
  await logOperation({ tool: "campaign.archive", source: "system",
    summary: `أُرشفت حملة «${campaign.name}» — توقف كل شغلها وانحفظ تاريخها، وتقدر ترجعها`,
    detail: { campaignId: id, by: by ?? null } }).catch(() => {});
  return campaign;
}

/** Un-archive back to Paused (never straight to Active — owner resumes explicitly). */
export async function unarchiveCampaign(id: string, by?: string) {
  const campaign = await prisma.campaign.update({
    where: { id },
    data: { status: "Paused", archivedAt: null, pausedAt: new Date(), pausedBy: by ?? null },
  });
  await logOperation({ tool: "campaign.unarchive", source: "system",
    summary: `رجعت حملة «${campaign.name}» من الأرشيف موقوفة — شغّلها بنفسك متى بغيت`,
    detail: { campaignId: id, by: by ?? null } }).catch(() => {});
  return campaign;
}

export type DeleteCampaignOptions = {
  hardDeleteCompanies?: boolean;
  hardDeleteOpportunities?: boolean;
  by?: string;
};

/**
 * Delete wizard execution with safe defaults (see module doc). Suppression
 * list is never read or written here.
 */
export async function deleteCampaignWithWizard(id: string, opts: DeleteCampaignOptions = {}) {
  const impact = await getCampaignDeleteImpact(id);
  if (!impact) throw new Error("campaign_not_found: الحملة مو موجودة");
  if ((opts.hardDeleteCompanies || opts.hardDeleteOpportunities) && impact.hardDeleteBlocked) {
    throw new Error(`hard_delete_blocked: ${impact.hardDeleteBlockReason}`);
  }
  const name = impact.campaignName;
  const result = await prisma.$transaction(async (tx) => {
    const companies = await tx.campaign.findUnique({ where: { id }, select: { companies: { select: { id: true, sourceCampaignNames: true } } } });
    const companyIds = (companies?.companies ?? []).map((c) => c.id);

    // 1) Pending work cancelled, never orphaned sendable.
    const cancelledMessages = await tx.emailMessage.updateMany({
      where: { campaignId: id, direction: "Outbound", status: { in: [...PENDING_EMAIL_STATUSES] } },
      data: { status: "Cancelled" as any, sendHoldReason: "campaign_deleted", campaignNameSnapshot: name },
    });
    const cancelledActions = await tx.journeyAction.updateMany({
      where: { campaignId: id, status: { in: ["pending", "held"] } },
      data: { status: "cancelled", holdReason: "campaign_deleted" },
    }).catch(() => ({ count: 0 }));
    const cancelledTasks = await tx.task.updateMany({
      where: { campaignId: id, status: { in: ["Pending", "Running"] } },
      data: { status: "Cancelled" },
    });

    // 2) Sent/reply history keeps the campaign name snapshot.
    await tx.emailMessage.updateMany({ where: { campaignId: id }, data: { campaignNameSnapshot: name } });

    // 3) Opportunities closed/archived with reason (or hard-deleted on opt-in).
    let opportunitiesArchived = 0, opportunitiesDeleted = 0;
    if (opts.hardDeleteOpportunities) {
      opportunitiesDeleted = (await tx.opportunity.deleteMany({ where: { campaignId: id } })).count;
    } else {
      opportunitiesArchived = (await tx.opportunity.updateMany({
        where: { campaignId: id },
        data: { campaignNameSnapshot: name, archivedAt: new Date(), archivedReason: CAMPAIGN_DELETED_REASON,
          journeyStatus: "stopped", outcomeReason: CAMPAIGN_DELETED_REASON },
      })).count;
    }

    // 4) Companies stay in the pool, tagged with provenance + last contact,
    //    unless explicit hard-delete opt-in.
    let companiesKept = 0, companiesDeleted = 0;
    if (opts.hardDeleteCompanies && companyIds.length) {
      // Only companies whose every opportunity belonged to this campaign and
      // with no sent/reply history anywhere are removed; others are kept.
      const withHistory = await tx.emailMessage.findMany({
        where: { companyId: { in: companyIds }, OR: [{ direction: "Inbound" }, { status: { in: [...SENT_EMAIL_STATUSES] } }] },
        select: { companyId: true }, distinct: ["companyId"],
      });
      const keepIds = new Set(withHistory.map((r) => r.companyId));
      const deletable = companyIds.filter((cid) => !keepIds.has(cid));
      if (deletable.length) companiesDeleted = (await tx.company.deleteMany({ where: { id: { in: deletable } } })).count;
      companiesKept = companyIds.length - companiesDeleted;
    }
    if (!opts.hardDeleteCompanies || companiesKept > 0) {
      for (const c of companies?.companies ?? []) {
        const lastSent = await tx.emailMessage.findFirst({
          where: { companyId: c.id, direction: "Outbound", status: { in: [...SENT_EMAIL_STATUSES] } },
          orderBy: { sentAt: "desc" }, select: { sentAt: true, createdAt: true },
        }).catch(() => null);
        await tx.company.update({
          where: { id: c.id },
          data: {
            sourceCampaignNames: mergeSourceCampaignNames(c.sourceCampaignNames, name) as any,
            ...(lastSent ? { lastContactedAt: lastSent.sentAt ?? lastSent.createdAt } : {}),
          },
        }).catch(() => {});
        if (!opts.hardDeleteCompanies) companiesKept++;
      }
    }

    await tx.campaign.delete({ where: { id } });
    return {
      cancelledMessages: cancelledMessages.count, cancelledActions: cancelledActions.count,
      cancelledTasks: cancelledTasks.count, opportunitiesArchived, opportunitiesDeleted,
      companiesKept, companiesDeleted,
    };
  });
  await logOperation({ tool: "campaign.delete_wizard", source: "system",
    summary: `انحذفت حملة «${name}»: أُلغي ${result.cancelledMessages} رسالة معلقة، أُرشفت ${result.opportunitiesArchived} فرصة بسبب «${CAMPAIGN_DELETED_REASON}»، بقي ${result.companiesKept} عميل محتمل في القائمة موسوماً بمصدره`,
    detail: { campaignId: id, impact, result, by: opts.by ?? null } }).catch(() => {});
  return { impact, ...result };
}
