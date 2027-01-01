import { prisma } from "@/lib/prisma";
import { createHash, randomBytes } from "crypto";
import { NURTURE_STEPS } from "@/lib/growth-complete";
import { createChannelTask } from "./channel-tasks";
import { logOperation } from "./logger";

/** Consented subscribers with double opt-in, page-visit tracking, and a
 *  separate nurture journey. Rules (owner): explicit consent only, nurture
 *  for confirmed subscribers only, exit immediately on reply/booking/
 *  unsubscribe, and nurture steps are owner tasks — nothing auto-sends.
 *  The confirmation token is returned to the caller to deliver through an
 *  existing approved path; this service never emails it itself. */

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function subscribe(input: {
  email: string; name?: string; phone?: string; consent: boolean;
  consentSource?: string; companyId?: string; contactId?: string;
  utm?: Record<string, string>;
}) {
  const email = (input.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false as const, error: "بريد إلكتروني صحيح مطلوب" };
  if (input.consent !== true) return { ok: false as const, error: "الاشتراك يحتاج موافقة صريحة — علّم على خانة الموافقة أولاً" };
  const suppressed = await prisma.suppression.findUnique({ where: { email } }).catch(() => null);
  if (suppressed) return { ok: false as const, error: "هذا البريد في قائمة الممنوعين — ما نقدر نشتركه" };
  const token = randomBytes(24).toString("hex");
  const now = new Date();
  const existing = await prisma.subscriber.findUnique({ where: { email } }).catch(() => null);
  if (existing?.status === "confirmed") return { ok: true as const, status: "confirmed" as const, subscriberId: existing.id };
  const data = {
    name: input.name?.trim() || existing?.name || null,
    phone: input.phone?.trim() || existing?.phone || null,
    companyId: input.companyId ?? existing?.companyId ?? null,
    contactId: input.contactId ?? existing?.contactId ?? null,
    status: "pending", consentAt: now, consentSource: input.consentSource ?? "form",
    confirmTokenHash: hashToken(token), confirmExpiresAt: new Date(now.getTime() + 48 * 3600000),
    unsubscribedAt: null, utm: (input.utm ?? {}) as any,
  };
  const row = existing
    ? await prisma.subscriber.update({ where: { id: existing.id }, data })
    : await prisma.subscriber.create({ data: { email, ...data } });
  await logOperation({ tool: "public.subscribe", source: "system", summary: `اشتراك بانتظار التأكيد: ${email} (${data.consentSource})` }).catch(() => {});
  return { ok: true as const, status: "pending" as const, subscriberId: row.id, confirmToken: token, confirmExpiresAt: data.confirmExpiresAt };
}

export async function confirmSubscription(token: string, now = new Date()) {
  if (!token) return { ok: false as const, error: "رابط التأكيد ناقص" };
  const row = await prisma.subscriber.findFirst({ where: { confirmTokenHash: hashToken(token) } }).catch(() => null);
  if (!row) return { ok: false as const, error: "رابط التأكيد غير صالح" };
  if (row.status === "confirmed") return { ok: true as const, status: "confirmed" as const, subscriberId: row.id };
  if (!row.confirmExpiresAt || row.confirmExpiresAt < now) {
    return { ok: false as const, error: "انتهت صلاحية رابط التأكيد — اشترك من جديد ليصلك رابط جديد" };
  }
  await prisma.subscriber.update({
    where: { id: row.id },
    data: { status: "confirmed", confirmedAt: now, confirmTokenHash: null, confirmExpiresAt: null },
  });
  await enrollNurture(row.id).catch(() => null);
  await logOperation({ tool: "public.subscribe_confirm", source: "system", summary: `أكّد اشتراكه: ${row.email}` }).catch(() => {});
  return { ok: true as const, status: "confirmed" as const, subscriberId: row.id };
}

export async function unsubscribeSubscriber(email: string) {
  const e = (email || "").trim().toLowerCase();
  const row = await prisma.subscriber.findUnique({ where: { email: e } }).catch(() => null);
  if (!row) return { ok: false as const, error: "غير موجود" };
  await prisma.subscriber.update({ where: { id: row.id }, data: { status: "unsubscribed", unsubscribedAt: new Date(), confirmTokenHash: null } });
  await exitNurture(row.id, "unsubscribed");
  return { ok: true as const };
}

export async function listSubscribers(opts: { status?: string; q?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.status) where.status = opts.status;
  if (opts.q) where.OR = [{ email: { contains: opts.q, mode: "insensitive" } }, { name: { contains: opts.q, mode: "insensitive" } }];
  const [items, counts] = await Promise.all([
    prisma.subscriber.findMany({ where, orderBy: { createdAt: "desc" }, take: Math.min(opts.take ?? 100, 200), include: { enrollments: true } }),
    prisma.subscriber.groupBy({ by: ["status"], _count: true }).catch(() => []),
  ]);
  return { items, counts: Object.fromEntries((counts as any[]).map((c) => [c.status, c._count])) };
}

// ------------------------------------------------------------------ nurture
export async function enrollNurture(subscriberId: string, journeyKey = "default") {
  const sub = await prisma.subscriber.findUnique({ where: { id: subscriberId } });
  if (!sub || sub.status !== "confirmed") return { ok: false as const, error: "التغذية للمشتركين المؤكدين فقط" };
  const enrollment = await prisma.nurtureEnrollment.upsert({
    where: { subscriberId_journeyKey: { subscriberId, journeyKey } },
    create: { subscriberId, journeyKey, status: "active", currentStep: 0, nextDueAt: new Date() },
    update: {},
  });
  if (enrollment.status === "active" && enrollment.currentStep === 0) {
    await createNurtureStepTask(sub, enrollment.id, 0);
  }
  return { ok: true as const, enrollment };
}

async function createNurtureStepTask(sub: any, enrollmentId: string, stepIndex: number) {
  const step = NURTURE_STEPS[stepIndex];
  if (!step) return null;
  return createChannelTask({
    channel: step.channel,
    title: `${step.title}: ${sub.name || sub.email}`,
    instructions: `${step.instructions}\nالمشترك: ${sub.email}${sub.phone ? ` — ${sub.phone}` : ""}`,
    dueAt: new Date(Date.now() + step.afterDays * 86400000),
    companyId: sub.companyId ?? null,
    stepId: `nurture-${step.step}`,
    dedupeKey: `nurture:${enrollmentId}:${step.step}`,
  });
}

/** Advance due nurture enrollments: create the next step task. Task only. */
export async function runDueNurture(now = new Date()): Promise<{ advanced: number; completed: number }> {
  const due = await prisma.nurtureEnrollment.findMany({
    where: { status: "active", nextDueAt: { lte: now } },
    include: { subscriber: true }, take: 100,
  }).catch(() => []);
  let advanced = 0, completed = 0;
  for (const en of due as any[]) {
    if (en.subscriber.status !== "confirmed") { await exitNurture(en.subscriberId, "unsubscribed"); continue; }
    const next = en.currentStep + 1;
    if (next >= NURTURE_STEPS.length) {
      await prisma.nurtureEnrollment.update({ where: { id: en.id }, data: { status: "completed", nextDueAt: null } }).catch(() => {});
      completed++;
    } else {
      await createNurtureStepTask(en.subscriber, en.id, next).catch(() => null);
      await prisma.nurtureEnrollment.update({
        where: { id: en.id },
        data: { currentStep: next, nextDueAt: new Date(now.getTime() + (NURTURE_STEPS[next].afterDays - NURTURE_STEPS[en.currentStep].afterDays) * 86400000) },
      }).catch(() => {});
      advanced++;
    }
  }
  return { advanced, completed };
}

export async function exitNurture(subscriberId: string, reason: string): Promise<number> {
  const active = await prisma.nurtureEnrollment.findMany({
    where: { subscriberId, status: "active" }, select: { id: true },
  }).catch(() => []);
  if (!active.length) return 0;
  const res = await prisma.nurtureEnrollment.updateMany({
    where: { subscriberId, status: "active" },
    data: { status: "exited", exitReason: reason, exitedAt: new Date(), nextDueAt: null },
  }).catch(() => ({ count: 0 }));
  for (const en of active) {
    await prisma.journeyTask.updateMany({
      where: { dedupeKey: { startsWith: `nurture:${en.id}:` }, status: { in: ["pending", "snoozed"] } },
      data: { status: "cancelled", cancelledAt: new Date(), cancelReason: `خروج من التغذية: ${reason}` },
    }).catch(() => {});
  }
  return res.count;
}

export async function exitNurtureForEmail(email: string, reason: string): Promise<number> {
  const sub = await prisma.subscriber.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true } }).catch(() => null);
  return sub ? exitNurture(sub.id, reason) : 0;
}

export async function exitNurtureForCompany(companyId: string, reason: string): Promise<number> {
  const subs = await prisma.subscriber.findMany({ where: { companyId }, select: { id: true } }).catch(() => []);
  let n = 0;
  for (const s of subs) n += await exitNurture(s.id, reason);
  return n;
}

// ------------------------------------------------------------- page visits
export async function recordPageVisit(input: {
  slug?: string; path?: string; visitorKey?: string; referrer?: string;
  utm?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string };
  email?: string; companyId?: string; contactId?: string; subscriberId?: string;
}) {
  let landingPageId: string | null = null;
  if (input.slug) {
    const page = await prisma.landingPage.findFirst({ where: { slug: input.slug }, select: { id: true } }).catch(() => null);
    landingPageId = page?.id ?? null;
  }
  let { companyId, contactId, subscriberId } = input;
  const email = input.email?.trim().toLowerCase();
  if (email && (!companyId || !subscriberId)) {
    const [company, contact, sub] = await Promise.all([
      companyId ? null : prisma.company.findFirst({ where: { OR: [{ email }, { salesEmail: email }, { adminEmail: email }] }, select: { id: true } }).catch(() => null),
      contactId ? null : prisma.contact.findFirst({ where: { email }, select: { id: true, companyId: true } }).catch(() => null),
      subscriberId ? null : prisma.subscriber.findUnique({ where: { email }, select: { id: true } }).catch(() => null),
    ]);
    companyId = companyId ?? (company as any)?.id ?? (contact as any)?.companyId ?? undefined;
    contactId = contactId ?? (contact as any)?.id ?? undefined;
    subscriberId = subscriberId ?? (sub as any)?.id ?? undefined;
  }
  const visit = await prisma.pageVisit.create({
    data: {
      landingPageId, slug: input.slug ?? null, path: input.path ?? (input.slug ? `/landing/${input.slug}` : "/"),
      visitorKey: input.visitorKey?.slice(0, 100) ?? null, referrer: input.referrer?.slice(0, 500) ?? null,
      companyId: companyId ?? null, contactId: contactId ?? null, subscriberId: subscriberId ?? null,
      utmSource: input.utm?.source ?? null, utmMedium: input.utm?.medium ?? null,
      utmCampaign: input.utm?.campaign ?? null, utmTerm: input.utm?.term ?? null, utmContent: input.utm?.content ?? null,
    },
  });
  if (input.slug) {
    const { incrementLandingViews } = await import("./landing-pages");
    await incrementLandingViews(input.slug).catch(() => {});
  }
  return visit;
}

/** Conversion report. Root cause of the "empty" report (2027-01-01): it
 *  only counted landing visits/subscribers/bookings — all zero while the
 *  real funnel (657 dispatched) lived in EmailMessage/Opportunity — and
 *  every query was catch(()=>0), so a failure and a true zero looked the
 *  same. Now it returns BOTH funnels, always, even at zero, with
 *  definitions, and names any query that failed instead of hiding it. */
export async function conversionReport(days = 30) {
  const since = new Date(Date.now() - days * 86400000);
  const errors: string[] = [];
  const guard = async <T,>(label: string, run: () => Promise<T>, fallback: T): Promise<T> => {
    try { return await run(); } catch (e: any) {
      errors.push(`${label}: ${String(e?.message ?? e).slice(0, 160)}`);
      return fallback;
    }
  };
  const [visits, leads, confirmed, bookings, byCampaign] = await Promise.all([
    guard("visits", () => prisma.pageVisit.count({ where: { createdAt: { gte: since } } }), 0),
    guard("leads", () => prisma.landingLead.count({ where: { createdAt: { gte: since } } }), 0),
    guard("confirmedSubscribers", () => prisma.subscriber.count({ where: { confirmedAt: { gte: since } } }), 0),
    guard("bookings", () => prisma.booking.count({ where: { createdAt: { gte: since }, status: "confirmed" } }), 0),
    guard("byUtmCampaign", () => prisma.pageVisit.groupBy({ by: ["utmCampaign"], where: { createdAt: { gte: since } }, _count: true }), [] as any[]),
  ]);
  const uniqueVisitors = await guard("uniqueVisitors", () => prisma.pageVisit.findMany({
    where: { createdAt: { gte: since }, visitorKey: { not: null } }, select: { visitorKey: true }, distinct: ["visitorKey"],
  }).then((r) => r.length), 0);

  // Outreach funnel for the same window, from the campaign KPI layer so
  // every definition matches the insights page and MCP exactly.
  const { getCampaignKpis } = await import("./campaign-kpis");
  const k = await guard("outreachFunnel", () => getCampaignKpis(), null as any);
  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);
  const outreach = k ? {
    sent: k.sent, delivered: k.delivered, bounced: k.bounced,
    opened: k.opened, clicked: k.clicked,
    replies: k.replies, positiveReplies: k.positiveReplies,
    contactedOpportunities: k.contactedOpportunities, meetings: k.meetings,
    replyRatePercent: k.replyRatePercent,
    positiveReplyRatePercent: k.positiveReplyRatePercent,
    meetingsPer100Sent: k.meetingsPer100Sent,
    genericEmailPercent: k.genericEmailPercent,
    measurementHealth: k.measurementHealth,
    segments: k.segments, formulaCohorts: k.formulaCohorts,
    preSendDataQuality: k.preSendDataQuality,
  } : null;
  return {
    days, visits, uniqueVisitors, leads, confirmedSubscribers: confirmed, bookings,
    leadRatePercent: pct(leads, visits), subscribeRatePercent: pct(confirmed, visits),
    bookingRatePercent: pct(bookings, visits),
    byUtmCampaign: (byCampaign as any[]).map((c) => ({ utmCampaign: c.utmCampaign ?? "(بدون حملة)", visits: c._count }))
      .sort((a, b) => b.visits - a.visits),
    outreach,
    definitions: {
      landing: "زيارات صفحات العرض ← عملاء ← مشتركون مؤكدون ← حجوزات، داخل الفترة. صفر هنا يعني ما فيه زيارات مسجلة، مو إن التقرير فاضي.",
      outreach: "قمع التواصل كل الوقت (مو بس الفترة): رسائل طلعت شاملة المرتدة ← وصلت ← انفتحت/انضغطت ← ردود ← ردود إيجابية ← اجتماعات. مقام نسبة الرد = الفرص المتواصل معها.",
      ...(k?.definitions ?? {}),
    },
    errors,
    note: errors.length
      ? "بعض الاستعلامات فشلت وانذكرت في errors — الأصفار المقابلة لها غير مؤكدة، لا تعاملها كحقيقة."
      : "كل الأرقام من استعلامات ناجحة؛ الصفر صفر حقيقي.",
  };
}
