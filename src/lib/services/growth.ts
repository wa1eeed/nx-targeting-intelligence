import { prisma } from "@/lib/prisma";
import { interestScore, abVerdict, deliverabilityHealth, type Interest } from "@/lib/growth";
import { createTask } from "./tasks";
import { logOperation } from "./logger";
import { logActivity } from "./activity";

/** Interest, A/B results and deliverability — all derived from the one pure
 *  definitions module (@/lib/growth) so every surface shows the same number. */

function signalsFromEmails(emails: any[], inbound: any[]) {
  let opens = 0, clicks = 0, last: Date | null = null;
  let bounced = false, complained = false;
  for (const e of emails) {
    const events = Array.isArray(e.deliveryEvents) ? e.deliveryEvents : [];
    opens += events.filter((x: any) => x?.type === "email.opened").length || (e.openedAt ? 1 : 0);
    clicks += events.filter((x: any) => x?.type === "email.clicked").length || (e.clickedAt ? 1 : 0);
    for (const d of [e.clickedAt, e.openedAt]) if (d && (!last || new Date(d) > last)) last = new Date(d);
    if (e.status === "Bounced") bounced = true;
    if (e.status === "Complained") complained = true;
  }
  const interestedReply = inbound.some((m: any) => m?.raw?._classification === "interested");
  for (const m of inbound) if (m.receivedAt && (!last || new Date(m.receivedAt) > last)) last = new Date(m.receivedAt);
  return { opens, clicks, replies: inbound.length, interestedReply, lastEventAt: last, bounced, complained };
}

export type HotCompany = {
  opportunityId: string; companyId: string; companyName: string; status: string;
  interest: Interest; phone: string; whatsapp: string;
};

/** Hottest active opportunities right now (score >= 25), best first. */
export async function getHotCompanies(limit = 10): Promise<HotCompany[]> {
  const opps = await prisma.opportunity.findMany({
    where: { status: { in: ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"] as any } },
    include: {
      company: true,
      emails: { select: { direction: true, status: true, openedAt: true, clickedAt: true, deliveryEvents: true, receivedAt: true, raw: true } },
    },
    orderBy: { updatedAt: "desc" }, take: 300,
  }).catch(() => []);
  const out: HotCompany[] = [];
  for (const o of opps as any[]) {
    const outbound = o.emails.filter((e: any) => e.direction === "Outbound");
    const inbound = o.emails.filter((e: any) => e.direction === "Inbound");
    const interest = interestScore(signalsFromEmails(outbound, inbound));
    if (interest.score < 25) continue;
    out.push({
      opportunityId: o.id, companyId: o.companyId,
      companyName: o.company?.nameAr || o.company?.nameEn || "شركة",
      status: o.status, interest,
      phone: o.company?.phone || o.company?.mobile || "",
      whatsapp: o.company?.whatsapp || o.company?.mobile || "",
    });
  }
  return out.sort((a, b) => b.interest.score - a.interest.score).slice(0, limit);
}

/** On a click/open: if the company turned hot, create ONE follow-up task per
 *  opportunity per day (idempotent via an OperationLog marker). Task only —
 *  no WhatsApp or email is ever auto-sent from here. */
export async function maybeCreateHotTask(opportunityId: string | null | undefined): Promise<boolean> {
  if (!opportunityId) return false;
  const opp = await prisma.opportunity.findUnique({
    where: { id: opportunityId },
    include: { company: true, campaign: { select: { status: true } },
      emails: { select: { direction: true, status: true, openedAt: true, clickedAt: true, deliveryEvents: true, receivedAt: true, raw: true } } },
  }).catch(() => null) as any;
  if (!opp || ["Won", "Lost"].includes(opp.status)) return false;
  if (opp.campaign && opp.campaign.status !== "Active") return false;
  const interest = interestScore(signalsFromEmails(
    opp.emails.filter((e: any) => e.direction === "Outbound"),
    opp.emails.filter((e: any) => e.direction === "Inbound")));
  if (interest.level !== "hot") return false;
  const day = new Date().toISOString().slice(0, 10);
  const marker = `hot:${opportunityId}:${day}`;
  const existing = await prisma.operationLog.findFirst({
    where: { tool: "interest.hot", summary: marker }, select: { id: true },
  }).catch(() => null);
  if (existing) return false;
  const name = opp.company?.nameAr || opp.company?.nameEn || "شركة";
  const phone = opp.company?.whatsapp || opp.company?.mobile || opp.company?.phone || "";
  await createTask({
    instructions: `عميل ساخن (${interest.score}/100): ${name} — ${interest.reasons.join("، ")}. تابعه اليوم${phone ? ` على ${phone}` : ""}: اتصال أو واتساب منك، واعرض مكالمة عرض قصيرة.`,
    type: "Followup", priority: "Urgent", campaignId: opp.campaignId, opportunityId: opp.id, createdBy: "system",
  }).catch(() => null);
  await logOperation({ tool: "interest.hot", source: "system", summary: marker,
    detail: { opportunityId, score: interest.score, reasons: interest.reasons } }).catch(() => {});
  await logActivity({ type: "followup", summary: `صار عميلاً ساخناً (${interest.score}/100): ${interest.reasons.join("، ")} — أُنشئت مهمة متابعة اليوم`,
    opportunityId: opp.id, companyId: opp.companyId, source: "system" }).catch(() => {});
  return true;
}

/** A/B results for a campaign, judged on reply then click. */
export async function getAbResults(campaignId: string) {
  const rows = await prisma.emailMessage.findMany({
    where: { campaignId, direction: "Outbound", abVariant: { in: ["A", "B"] } } as any,
    select: { id: true, abVariant: true, status: true, clickedAt: true, sentAt: true, opportunityId: true } as any,
    take: 5000,
  }).catch(() => []) as any[];
  if (!rows.length) return null;
  const inbound = await prisma.emailMessage.findMany({
    where: { campaignId, direction: "Inbound" }, select: { opportunityId: true }, take: 5000,
  }).catch(() => []);
  const repliedOpps = new Set(inbound.map((m: any) => m.opportunityId).filter(Boolean));
  const stats = (v: string) => {
    const mine = rows.filter((r) => r.abVariant === v && r.sentAt);
    return {
      sent: mine.length,
      clicked: mine.filter((r) => r.clickedAt || r.status === "Clicked").length,
      replied: new Set(mine.filter((r) => repliedOpps.has(r.opportunityId)).map((r) => r.opportunityId)).size,
    };
  };
  return abVerdict(stats("A"), stats("B"));
}

/** Deliverability over the last N days from our own send record. */
export async function getDeliverability(days = 30) {
  const since = new Date(Date.now() - days * 86400000);
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Outbound", sentAt: { gte: since } },
    select: { status: true }, take: 20000,
  }).catch(() => []);
  const suppressions = await prisma.suppression.count({ where: { createdAt: { gte: since } } }).catch(() => 0);
  const input = {
    sent: rows.length,
    delivered: rows.filter((r: any) => ["Delivered", "Opened", "Clicked"].includes(r.status)).length,
    bounced: rows.filter((r: any) => r.status === "Bounced").length,
    complained: rows.filter((r: any) => r.status === "Complained").length,
    unsubscribed: suppressions,
  };
  return { days, input, health: deliverabilityHealth(input) };
}
