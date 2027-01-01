import { prisma } from "@/lib/prisma";
import { campaignKpis, isGenericEmail } from "@/lib/campaign-metrics";
import { NOT_TEST_EMAIL, NOT_TEST_OPPORTUNITY } from "./test-data";

/** Campaign KPIs that decide continue/stop (owner analysis 2027-01-01):
 *  positive reply rate, meetings per 100 sent, segment performance,
 *  formula cohorts, data quality, measurement health. One query set,
 *  pure computation in campaign-metrics.campaignKpis. Test data excluded.
 *  Read-only — never sends, never mutates. */
export async function getCampaignKpis(now = new Date()) {
  const [outbound, inbound, meetings, queued] = await Promise.all([
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", sentAt: { not: null }, AND: [NOT_TEST_EMAIL] } as any,
      select: {
        status: true, sentAt: true, openedAt: true, clickedAt: true,
        toEmail: true, opportunityId: true,
        company: { select: { sector: true, activity: true, city: true } },
      },
      take: 50000,
    }).catch(() => [] as any[]),
    prisma.emailMessage.findMany({
      where: { direction: "Inbound", AND: [NOT_TEST_EMAIL] } as any,
      select: { opportunityId: true, replyIntent: true, raw: true },
      take: 20000,
    }).catch(() => [] as any[]),
    prisma.opportunity.count({
      where: { ...NOT_TEST_OPPORTUNITY, status: { in: ["Meeting", "Quote", "Won"] } } as any,
    }).catch(() => 0),
    // Pre-send data quality: what is about to go out, before it goes.
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: { in: ["Draft", "Approved"] }, AND: [NOT_TEST_EMAIL] } as any,
      select: { toEmail: true },
      take: 20000,
    }).catch(() => [] as any[]),
  ]);
  const rows = (outbound as any[]).map((o) => ({
    status: o.status, sentAt: o.sentAt, openedAt: o.openedAt, clickedAt: o.clickedAt,
    toEmail: o.toEmail, opportunityId: o.opportunityId,
    sector: o.company?.sector ?? null, activity: o.company?.activity ?? null,
    city: o.company?.city ?? null,
  }));
  const replies = (inbound as any[])
    .filter((m) => (m.raw?._classification ?? null) !== "auto_reply")
    .map((m) => ({
      opportunityId: m.opportunityId,
      intent: m.replyIntent ?? null,
      classification: (m.raw?._classification ?? null) as string | null,
    }));
  const contacted = new Set(rows.map((r) => r.opportunityId).filter(Boolean)).size;
  const kpis = campaignKpis({
    outbound: rows, inbound: replies,
    contactedOpportunities: contacted, meetings, now,
  });
  const queuedGeneric = (queued as any[]).filter((q) => isGenericEmail(q.toEmail)).length;
  return {
    ...kpis,
    preSendDataQuality: {
      queuedOrDraft: (queued as any[]).length,
      genericEmailCount: queuedGeneric,
      genericEmailPercent: (queued as any[]).length
        ? Math.round((queuedGeneric / (queued as any[]).length) * 1000) / 10 : 0,
      expectedBouncePercent: kpis.expectedBouncePercent,
      note: "قبل الإرسال: نسبة البريد العام في الطابور + الارتداد المتوقع من تاريخ الإرسال الفعلي. بريد عام فوق 50% يعني الاستهداف يحتاج صاحب قرار، مو رسالة أجمل.",
    },
  };
}
