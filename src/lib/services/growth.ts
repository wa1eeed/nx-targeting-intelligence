import { prisma } from "@/lib/prisma";
import { isHumanReplyEmail } from "@/lib/reply-classify";
import { Prisma } from "@prisma/client";
import { humanReplyWhere } from "@/lib/reply-classify";
import { interestScore, abVerdict, deliverabilityHealth, suppressionKind, resolveHotContact, type Interest, type HotContact } from "@/lib/growth";
import { NOT_TEST_OPPORTUNITY, NOT_TEST_EMAIL } from "./test-data";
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
  /** Resolved contact route: numbers completed from company + contacts,
   *  missing channels named, needsNumberSearch when unreachable. */
  contact: HotContact;
  isTest: boolean;
};

/** Hottest active opportunities right now (score >= 25), best first.
 *  Test companies excluded unless includeTest is explicit. */
export async function getHotCompanies(limit = 10, opts: { includeTest?: boolean } = {}): Promise<HotCompany[]> {
  const opps = await prisma.opportunity.findMany({
    where: {
      status: { in: ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"] as any },
      ...(opts.includeTest ? {} : NOT_TEST_OPPORTUNITY),
    } as any,
    include: {
      company: { include: { contacts: true } },
      emails: { select: { direction: true, status: true, openedAt: true, clickedAt: true, deliveryEvents: true, receivedAt: true, raw: true } },
    },
    orderBy: { updatedAt: "desc" }, take: 300,
  }).catch(() => []);
  const out: HotCompany[] = [];
  for (const o of opps as any[]) {
    const outbound = o.emails.filter((e: any) => e.direction === "Outbound");
    const inbound = o.emails.filter((e: any) => isHumanReplyEmail(e));
    const interest = interestScore(signalsFromEmails(outbound, inbound));
    if (interest.score < 25) continue;
    const contact = resolveHotContact(o.company, o.company?.contacts ?? []);
    out.push({
      opportunityId: o.id, companyId: o.companyId,
      companyName: o.company?.nameAr || o.company?.nameEn || "عميل محتمل",
      status: o.status, interest,
      phone: contact.phone,
      whatsapp: contact.whatsapp,
      contact,
      isTest: !!o.company?.isTest,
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
    include: { company: { include: { contacts: true } }, campaign: { select: { status: true } },
      emails: { select: { direction: true, status: true, openedAt: true, clickedAt: true, deliveryEvents: true, receivedAt: true, raw: true } } },
  }).catch(() => null) as any;
  if (!opp || ["Won", "Lost"].includes(opp.status)) return false;
  if (opp.company?.isTest) return false; // test data never escalates
  if (opp.campaign && opp.campaign.status !== "Active") return false;
  const interest = interestScore(signalsFromEmails(
    opp.emails.filter((e: any) => e.direction === "Outbound"),
    opp.emails.filter((e: any) => isHumanReplyEmail(e))));
  if (interest.level !== "hot") return false;
  const day = new Date().toISOString().slice(0, 10);
  const marker = `hot:${opportunityId}:${day}`;
  const existing = await prisma.operationLog.findFirst({
    where: { tool: "interest.hot", summary: marker }, select: { id: true },
  }).catch(() => null);
  if (existing) return false;
  const name = opp.company?.nameAr || opp.company?.nameEn || "عميل محتمل";
  // Complete the number from the company record AND its contacts first.
  // No phone and no WhatsApp → a number-search task precedes any call
  // task, and the notification does NOT escalate as "call now".
  const contact = resolveHotContact(opp.company, opp.company?.contacts ?? []);
  if (contact.needsNumberSearch) {
    const { createChannelTask } = await import("./channel-tasks");
    await createChannelTask({
      channel: "number_search",
      title: `ابحث عن رقم: ${name} (عميل ساخن ${interest.score}/100 بلا رقم)`,
      instructions: `${interest.reasons.join("، ")}. ${contact.nextStepAr} الناقص: هاتف وواتساب. بعد ما تلقى الرقم حدّث بيانات العميل المحتمل وجهات اتصاله، وبتنشأ مهمة الاتصال.`,
      companyId: opp.companyId, opportunityId: opp.id, campaignId: opp.campaignId,
      dedupeKey: `hot-number-search:${opportunityId}:${day}`,
      createdBy: "system",
    }).catch(() => null);
  } else {
    const phone = contact.whatsapp || contact.phone;
    await createTask({
      instructions: `عميل ساخن (${interest.score}/100): ${name} — ${interest.reasons.join("، ")}. تابعه اليوم على ${phone}: اتصال أو واتساب منك، واعرض مكالمة عرض قصيرة.${contact.missing.length ? ` الناقص: ${contact.missing.includes("phone") ? "الهاتف" : "الواتساب"}.` : ""}`,
      type: "Followup", priority: "Urgent", campaignId: opp.campaignId, opportunityId: opp.id, createdBy: "system",
    }).catch(() => null);
  }
  await logOperation({ tool: "interest.hot", source: "system", summary: marker,
    detail: { opportunityId, score: interest.score, reasons: interest.reasons, contact } }).catch(() => {});
  await logActivity({ type: "followup", summary: `صار عميلاً ساخناً (${interest.score}/100): ${interest.reasons.join("، ")} — ${contact.needsNumberSearch ? "أُنشئت مهمة بحث عن رقم قبل الاتصال" : "أُنشئت مهمة متابعة اليوم"}`,
    opportunityId: opp.id, companyId: opp.companyId, source: "system" }).catch(() => {});
  const { createNotification } = await import("./notifications-center");
  await createNotification({
    kind: "hot_company",
    title: contact.needsNumberSearch
      ? `عميل ساخن بلا رقم: ${name} (${interest.score}/100) — ابحث عن رقمه أولاً`
      : `عميل ساخن: ${name} (${interest.score}/100)`,
    body: `${interest.reasons.join("، ")}. ${contact.nextStepAr}`,
    href: `/opportunities/${opp.id}`,
    companyId: opp.companyId, opportunityId: opp.id,
    dedupeKey: `hot-notif:${marker}`,
  }).catch(() => {});
  return true;
}

/** A/B results for a campaign, judged on reply then click. */
export async function getAbResults(campaignId: string) {
  const rows = await prisma.emailMessage.findMany({
    where: { campaignId, direction: "Outbound", abVariant: { in: ["A", "B"] }, AND: [NOT_TEST_EMAIL] } as any,
    select: { id: true, abVariant: true, status: true, clickedAt: true, sentAt: true, opportunityId: true } as any,
    take: 5000,
  }).catch(() => []) as any[];
  if (!rows.length) return null;
  const inbound = await prisma.emailMessage.findMany({
    where: { campaignId, direction: "Inbound", AND: [NOT_TEST_EMAIL, humanReplyWhere(Prisma.AnyNull)] } as any, select: { opportunityId: true }, take: 5000,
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
    where: { direction: "Outbound", sentAt: { gte: since }, AND: [NOT_TEST_EMAIL] } as any,
    select: { status: true }, take: 20000,
  }).catch(() => []);
  const suppressionRows = await prisma.suppression.findMany({
    where: { createdAt: { gte: since } }, select: { reason: true }, take: 50000,
  }).catch(() => [] as Array<{ reason: string | null }>);
  const suppressedTotal = suppressionRows.length;
  const unsubscribed = suppressionRows.filter((r) => suppressionKind(r.reason) === "unsubscribed").length;
  const input = {
    sent: rows.length,
    delivered: rows.filter((r: any) => ["Delivered", "Opened", "Clicked"].includes(r.status)).length,
    bounced: rows.filter((r: any) => r.status === "Bounced").length,
    complained: rows.filter((r: any) => r.status === "Complained").length,
    unsubscribed,
    suppressedTotal,
  };
  return { days, input, health: deliverabilityHealth(input) };
}

// ------------------------------------------------------- complete growth
import { parseJourney } from "./journey";
import { createNotification } from "./notifications-center";

/** Hot/warm search with filters (query, level, min score, campaign). */
export async function searchHotCompanies(opts: {
  q?: string; level?: "hot" | "warm"; minScore?: number; campaignId?: string; limit?: number;
  includeTest?: boolean;
} = {}): Promise<HotCompany[]> {
  const all = await getHotCompanies(300, { includeTest: opts.includeTest });
  const q = (opts.q ?? "").trim().toLowerCase();
  let rows = all;
  if (opts.campaignId) {
    const opps = await prisma.opportunity.findMany({
      where: { campaignId: opts.campaignId }, select: { id: true },
    }).catch(() => []);
    const ids = new Set(opps.map((o: any) => o.id));
    rows = rows.filter((r) => ids.has(r.opportunityId));
  }
  return rows
    .filter((r) => !q || r.companyName.toLowerCase().includes(q))
    .filter((r) => !opts.level || r.interest.level === opts.level)
    .filter((r) => r.interest.score >= (opts.minScore ?? 25))
    .slice(0, Math.min(opts.limit ?? 50, 200));
}

function abStatsFor(rows: any[], repliedOpps: Set<string>, v: string) {
  const mine = rows.filter((r) => r.abVariant === v && r.sentAt);
  return {
    sent: mine.length,
    clicked: mine.filter((r) => r.clickedAt || r.status === "Clicked").length,
    replied: new Set(mine.filter((r) => repliedOpps.has(r.opportunityId)).map((r) => r.opportunityId)).size,
  };
}

/** Live A/B results per campaign AND per journey step, with significance. */
export async function getAbResultsByStep(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId }, select: { id: true, name: true, journey: true },
  }).catch(() => null);
  if (!campaign) return null;
  const rows = await prisma.emailMessage.findMany({
    where: { campaignId, direction: "Outbound", abVariant: { in: ["A", "B"] }, AND: [NOT_TEST_EMAIL] } as any,
    select: { abVariant: true, status: true, clickedAt: true, sentAt: true, opportunityId: true, journeyStepId: true } as any,
    take: 10000,
  }).catch(() => []) as any[];
  const inbound = await prisma.emailMessage.findMany({
    where: { campaignId, direction: "Inbound", AND: [NOT_TEST_EMAIL, humanReplyWhere(Prisma.AnyNull)] } as any, select: { opportunityId: true }, take: 10000,
  }).catch(() => []);
  const repliedOpps = new Set(inbound.map((m: any) => m.opportunityId).filter(Boolean));
  const journey = parseJourney(campaign.journey);
  const steps = (journey.steps ?? [])
    .filter((s) => s.abTest?.enabled || rows.some((r) => r.journeyStepId === s.id))
    .map((s) => {
      const stepRows = rows.filter((r) => r.journeyStepId === s.id);
      return {
        stepId: s.id, stepName: s.name || s.id,
        abEnabled: !!s.abTest?.enabled,
        splitPercentB: s.abTest?.splitPercentB ?? 50,
        verdict: abVerdict(abStatsFor(stepRows, repliedOpps, "A"), abStatsFor(stepRows, repliedOpps, "B")),
      };
    });
  return {
    campaignId, campaignName: campaign.name,
    overall: rows.length ? abVerdict(abStatsFor(rows, repliedOpps, "A"), abStatsFor(rows, repliedOpps, "B")) : null,
    steps,
  };
}

/** Apply the A/B winner to a journey step: the loser stops, the winner's
 *  copy becomes the step copy for FUTURE messages only. Existing messages
 *  are never touched. Requires a significant suggested winner unless the
 *  owner explicitly forces a variant. */
export async function applyAbWinner(campaignId: string, stepId: string, opts: {
  winner?: "A" | "B"; force?: boolean; by?: string;
} = {}) {
  const results = await getAbResultsByStep(campaignId);
  if (!results) return { ok: false as const, error: "الحملة غير موجودة" };
  const stepResult = results.steps.find((s) => s.stepId === stepId);
  if (!stepResult) return { ok: false as const, error: "الخطوة غير موجودة أو ما عليها اختبار A/B" };
  const winner = opts.winner ?? stepResult.verdict.suggestedWinner;
  if (!winner) {
    return { ok: false as const, error: `ما فيه فائز مؤكد إحصائياً بعد (ثقة ${stepResult.verdict.confidencePercent}%) — كمّل جمع الرسائل أو طبّق يدوياً بـ force` };
  }
  if (winner !== stepResult.verdict.suggestedWinner && !opts.force) {
    return { ok: false as const, error: "النسخة المختارة مو الفائز المؤكد — استخدم force للتطبيق اليدوي" };
  }
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { journey: true, name: true } });
  const journey = parseJourney(campaign?.journey);
  const steps = (journey.steps ?? []).map((s) => {
    if (s.id !== stepId) return s;
    const next: any = { ...s };
    if (winner === "B") {
      if (s.abTest?.subjectB?.trim()) next.subject = s.abTest.subjectB.trim();
      if (s.abTest?.bodyB?.trim()) next.body = s.abTest.bodyB.trim();
    }
    next.abTest = { ...(s.abTest ?? {}), enabled: false, winnerApplied: winner, winnerAppliedAt: new Date().toISOString(), winnerAppliedBy: opts.by ?? "owner" };
    return next;
  });
  await prisma.campaign.update({ where: { id: campaignId }, data: { journey: { enabled: journey.enabled, steps } as any } });
  await logOperation({
    tool: "ab.apply_winner", source: "ui",
    summary: `${opts.by ?? "المالك"} اعتمد النسخة ${winner} فائزة لخطوة ${stepId} في «${campaign?.name}» — أُوقفت النسخة الخاسرة، والرسائل القائمة ما تغيرت`,
    detail: { campaignId, stepId, winner, verdict: stepResult.verdict },
  }).catch(() => {});
  return { ok: true as const, winner, loserStopped: winner === "A" ? "B" : "A", verdict: stepResult.verdict };
}

/** Company summary: interest, pipeline, mail engagement, stop state,
 *  pending channel work, bookings and calls — one contract for the UI. */
export async function getCompanySummary(companyId: string) {
  const company: any = await prisma.company.findUnique({
    where: { id: companyId }, include: { contacts: true },
  }).catch(() => null);
  if (!company) return null;
  const [opps, emails, pendingTasks, bookings, calls] = await Promise.all([
    prisma.opportunity.findMany({ where: { companyId }, orderBy: { updatedAt: "desc" } }).catch(() => []),
    prisma.emailMessage.findMany({
      where: { companyId },
      select: { direction: true, status: true, openedAt: true, clickedAt: true, deliveryEvents: true, receivedAt: true, raw: true },
      take: 1000,
    }).catch(() => []),
    prisma.journeyTask.count({ where: { companyId, status: { in: ["pending", "snoozed"] } } }).catch(() => 0),
    prisma.booking.count({ where: { companyId, status: "confirmed", startsAt: { gte: new Date() } } }).catch(() => 0),
    prisma.callLog.count({ where: { companyId } }).catch(() => 0),
  ]);
  const outbound = (emails as any[]).filter((e) => e.direction === "Outbound");
  const inbound = (emails as any[]).filter((e) => isHumanReplyEmail(e));
  const interest = interestScore(signalsFromEmails(outbound, inbound));
  const byStatus: Record<string, number> = {};
  for (const o of opps as any[]) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
  const nextFollowup = (opps as any[])
    .filter((o) => o.followupAt && !["Won", "Lost"].includes(o.status))
    .sort((a, b) => new Date(a.followupAt).getTime() - new Date(b.followupAt).getTime())[0]?.followupAt ?? null;
  return {
    company: {
      id: company.id, nameAr: company.nameAr, nameEn: company.nameEn,
      sector: company.sector, activity: company.activity, city: company.city,
      email: company.email, phone: company.phone, mobile: company.mobile, whatsapp: company.whatsapp,
      website: company.website, fitScore: company.fitScore, archived: company.archived,
      isTest: !!company.isTest, isTestReason: company.isTestReason ?? null,
    },
    contact: resolveHotContact(company, company.contacts ?? []),
    outreach: {
      stopped: !!company.outreachStoppedAt,
      stoppedAt: company.outreachStoppedAt, stoppedReason: company.outreachStoppedReason, stoppedBy: company.outreachStoppedBy,
    },
    interest,
    opportunities: { total: opps.length, byStatus, nextFollowupAt: nextFollowup },
    email: {
      sent: outbound.filter((e: any) => ["Sent","Delivered","Opened","Clicked","Bounced","Complained"].includes(e.status)).length, // «رسائل طلعت» incl. bounced, one definition
      opened: outbound.filter((e: any) => e.openedAt).length,
      clicked: outbound.filter((e: any) => e.clickedAt).length,
      replied: inbound.length,
      bounced: outbound.filter((e: any) => e.status === "Bounced").length,
    },
    pendingChannelTasks: pendingTasks,
    upcomingBookings: bookings,
    callLogs: calls,
    triggerFacts: {
      commercialRegExpiresAt: company.commercialRegExpiresAt,
      licenseExpiresAt: company.licenseExpiresAt,
      tenderMatches: company.tenderMatches,
      newBranchAt: company.newBranchAt,
    },
  };
}
