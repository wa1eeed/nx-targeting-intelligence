import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { humanReplyWhere } from "@/lib/reply-classify";
import { parseJourney, JOURNEY_TRIGGER_LABEL, type JourneyStep } from "./journey";
import { plannedJourneyTotal } from "@/lib/message-journey-position";
import { effectiveEmailAssets, type MediaItem, type AttachmentItem } from "./emails";

/**
 * A pending automated send, resolved from its journey step into exactly the
 * message the engine will send — subject, body, recipient, language and the
 * inherited campaign assets — so every surface can show a faithful preview of
 * what will go out, plus a live countdown and a "run now" control.
 */
export type ScheduledSend = {
  id: string;
  stepId: string;
  dueAt: Date;
  overdue: boolean;
  held: boolean;
  heldReason: string | null;
  subject: string;
  body: string;
  stepName: string;
  action: "auto_send" | "queue";
  triggeredBy: string | null;
  toEmail: string;
  language: string;
  media: MediaItem[];
  attachments: AttachmentItem[];
  company: string | null;
  companyId: string | null;
  opportunityId: string;
  need: string;
  campaign: string | null;
  campaignId: string | null;
  stop: { reason?: string | null; at?: Date | string | null; by?: string | null; scope: "opportunity" | "company" } | null;
  seqLabel: string | null;
  /** Messages already sent to this opportunity's customer, oldest first — so the
   *  reviewer sees what went before this scheduled follow-up. */
  priorSent: { subject: string; status: string; sentAt: Date | string | null }[];
};

const TRIGGER_AR: Record<string, string> = {
  opened: "بعد الفتح",
  clicked: "بعد النقر",
  no_open: "لم تُفتح",
  no_reply: "لم يُرد",
};

export function triggeredByLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return TRIGGER_AR[v] ?? v;
}

type OppForSend = {
  id: string;
  need: string | null;
  companyId: string | null;
  campaignId: string | null;
  outreachStoppedAt?: Date | null;
  outreachStoppedReason?: string | null;
  outreachStoppedBy?: string | null;
  company: {
    nameAr?: string | null;
    nameEn?: string | null;
    email?: string | null;
    salesEmail?: string | null;
    procurementEmail?: string | null;
    adminEmail?: string | null;
    outreachStoppedAt?: Date | null;
    outreachStoppedReason?: string | null;
    outreachStoppedBy?: string | null;
  } | null;
  campaign: { name?: string | null; status?: string | null; sendingPaused?: boolean | null; defaultMedia?: unknown; defaultAttachments?: unknown; journey?: unknown } | null;
};

function companyEmail(c: OppForSend["company"]): string {
  if (!c) return "";
  return c.email || c.salesEmail || c.procurementEmail || c.adminEmail || "";
}

/** Resolve one pending JourneyAction + its step + opportunity into a ScheduledSend. */
function resolveScheduledSend(
  a: { id: string; stepId: string; dueAt: Date; triggeredBy: string | null; opportunityId: string },
  opp: OppForSend | undefined,
  step: JourneyStep | undefined,
  now: number,
): ScheduledSend {
  const companyName = opp?.company?.nameAr || opp?.company?.nameEn || null;
  const subject =
    step?.subject?.trim() || `متابعة — ${companyName ?? ""}`.trim() || step?.name || "خطوة مسار";
  const assets = effectiveEmailAssets({
    media: undefined,
    attachments: undefined,
    inheritCampaignAssets: step?.inheritAssets ?? true,
    campaign: opp?.campaign ?? null,
  });
  return {
    id: a.id,
    stepId: a.stepId,
    dueAt: a.dueAt,
    overdue: new Date(a.dueAt).getTime() < now,
    held: !!(opp?.campaign && ((opp.campaign as any).sendingPaused || ["Paused", "Archived", "Draft"].includes((opp.campaign as any).status ?? ""))),
    heldReason: opp?.campaign && ((opp.campaign as any).sendingPaused || ["Paused", "Archived", "Draft"].includes((opp.campaign as any).status ?? ""))
      ? "محتجزة بسبب إيقاف الحملة" : null,
    subject,
    body: step?.body?.trim() || "",
    stepName: step?.name || "",
    action: step?.action === "auto_send" ? "auto_send" : "queue",
    triggeredBy: a.triggeredBy,
    toEmail: companyEmail(opp?.company ?? null),
    language: "ar",
    media: assets.media,
    attachments: assets.attachments,
    company: companyName,
    companyId: opp?.companyId ?? null,
    opportunityId: a.opportunityId,
    need: opp?.need || "—",
    campaign: opp?.campaign?.name ?? null,
    campaignId: opp?.campaignId ?? null,
    stop: opp?.company?.outreachStoppedAt
      ? { reason: opp.company.outreachStoppedReason, at: opp.company.outreachStoppedAt, by: opp.company.outreachStoppedBy, scope: "company" }
      : opp?.outreachStoppedAt
        ? { reason: opp.outreachStoppedReason, at: opp.outreachStoppedAt, by: opp.outreachStoppedBy, scope: "opportunity" }
        : null,
    seqLabel: null,
    priorSent: [],
  };
}

/**
 * Pending automated sends, resolved to a faithful message preview, ordered by
 * due time. Scope it to one opportunity, one company (all its opportunities),
 * or the whole workspace (no filter) — the same timeline the engine will run.
 */
export async function getScheduledSends(
  filter?: { opportunityId?: string; companyId?: string; campaignId?: string },
): Promise<ScheduledSend[]> {
  let oppFilter: { id?: string; companyId?: string; campaignId?: string } | undefined;
  if (filter?.opportunityId) oppFilter = { id: filter.opportunityId };
  else if (filter?.companyId) oppFilter = { companyId: filter.companyId };
  else if (filter?.campaignId) oppFilter = { campaignId: filter.campaignId };

  const scopedOppIds = oppFilter
    ? (await prisma.opportunity.findMany({ where: oppFilter, select: { id: true } })).map((o) => o.id)
    : null;
  if (scopedOppIds && !scopedOppIds.length) return [];

  const rows = await prisma.journeyAction.findMany({
    where: { status: "pending", ...(scopedOppIds ? { opportunityId: { in: scopedOppIds } } : {}) },
    orderBy: { dueAt: "asc" },
    take: 200,
  });
  if (!rows.length) return [];

  const oppIds = [...new Set(rows.map((r) => r.opportunityId))];
  const opps = await prisma.opportunity.findMany({
    where: { id: { in: oppIds } },
    include: { company: true, campaign: true },
  });
  const oppById = new Map(opps.map((o) => [o.id, o as unknown as OppForSend]));

  // Prior sent messages for each opportunity (what already went to this customer).
  const priorEmails = await prisma.emailMessage.findMany({
    where: { opportunityId: { in: oppIds }, direction: "Outbound", status: { in: ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"] } },
    orderBy: [{ sentAt: "asc" }, { createdAt: "asc" }],
    select: { opportunityId: true, subject: true, status: true, sentAt: true, createdAt: true },
  });
  const priorByOpp = new Map<string, { subject: string; status: string; sentAt: Date | string | null }[]>();
  for (const e of priorEmails) {
    if (!e.opportunityId) continue;
    const arr = priorByOpp.get(e.opportunityId) ?? [];
    arr.push({ subject: e.subject, status: e.status, sentAt: e.sentAt ?? e.createdAt });
    priorByOpp.set(e.opportunityId, arr);
  }

  const stepById = new Map<string, JourneyStep>();
  // Message position in the sequence: the initial outreach is message 1, then each
  // journey step. total = steps + 1. seqByStep maps a step to "N of M".
  const seqByStep = new Map<string, { seq: number; total: number }>();
  const seenCampaigns = new Set<string>();
  for (const o of opps) {
    if (!o.campaign || seenCampaigns.has(o.campaign.id)) continue;
    seenCampaigns.add(o.campaign.id);
    const steps = parseJourney(o.campaign.journey).steps ?? [];
    steps.forEach((s, i) => {
      stepById.set(s.id, s);
      seqByStep.set(s.id, { seq: i + 2, total: steps.length + 1 });
    });
  }

  const now = Date.now();
  return rows.map((a) => {
    const sent = resolveScheduledSend(a, oppById.get(a.opportunityId), stepById.get(a.stepId), now);
    const info = seqByStep.get(a.stepId);
    sent.seqLabel = info ? `الرسالة ${info.seq} من ${info.total}` : null;
    sent.priorSent = priorByOpp.get(a.opportunityId) ?? [];
    return sent;
  });
}

/**
 * The full email journey for an opportunity or a campaign: every outbound email
 * bucketed by where it is in its lifecycle, plus the scheduled/upcoming sends
 * (pending JourneyActions) resolved to their journey-step subject + due time so
 * the UI can show a live countdown.
 */
export async function getEmailJourney(opts: { opportunityId?: string; campaignId?: string }) {
  const emailWhere = opts.opportunityId
    ? { opportunityId: opts.opportunityId }
    : { campaignId: opts.campaignId };

  const emails = await prisma.emailMessage.findMany({
    where: { direction: "Outbound", ...emailWhere },
    orderBy: { createdAt: "desc" },
    include: { company: true, campaign: true, opportunity: true, contact: true },
  });

  // Tag each email that was sent by a journey step with that step's name, so the
  // UI can show "which journey message this was".
  const stepNameById = new Map<string, string>();
  const seenCamp = new Set<string>();
  for (const e of emails) {
    const camp = (e as any).campaign;
    if (camp && !seenCamp.has(camp.id)) {
      seenCamp.add(camp.id);
      for (const s of parseJourney(camp.journey).steps ?? []) stepNameById.set(s.id, s.name || s.subject || "خطوة مسار");
    }
  }
  for (const e of emails) (e as any).journeyStepName = e.journeyStepId ? stepNameById.get(e.journeyStepId) ?? null : null;

  // Upcoming scheduled sends (resolved to a full preview) reuse the shared
  // resolver, scoped to this opportunity or campaign.
  const scheduled = await getScheduledSends(
    opts.opportunityId ? { opportunityId: opts.opportunityId } : { campaignId: opts.campaignId },
  );

  const inState = (s: string, arr: string[]) => arr.includes(s);
  const buckets = {
    sent: emails.filter((e) => inState(e.status, ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"])),
    inFlight: emails.filter((e) => inState(e.status, ["Queued", "Approved"])),
    drafts: emails.filter((e) => e.status === "Draft"),
    scheduled,
  };

  // Journey-level state (only meaningful for a single opportunity): did the customer
  // reply, is the automated journey still active/stopped/done, and how many messages
  // does the plan hold in total (initial + each journey step) so we can say "N of M".
  let journey: {
    opportunityStatus: string;
    journeyStatus: string;
    replied: boolean;
    repliedAt: Date | null;
    stoppedReason: string | null;
    stoppedAt: Date | null;
    total: number;
    sentOrdered: { id: string; seq: number }[];
  } | null = null;

  if (opts.opportunityId) {
    const [opp, inbound] = await Promise.all([
      prisma.opportunity.findUnique({
        where: { id: opts.opportunityId },
        select: {
          status: true,
          journeyStatus: true,
          outreachStoppedAt: true,
          outreachStoppedReason: true,
          campaign: { select: { journey: true } },
        },
      }),
      prisma.emailMessage.findFirst({
        where: { opportunityId: opts.opportunityId, direction: "Inbound", AND: [humanReplyWhere(Prisma.AnyNull)] } as any,
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
    ]);
    if (opp) {
      const steps = parseJourney(opp.campaign?.journey).steps ?? [];
      const total = plannedJourneyTotal(steps); // first + one follow-up slot + closing
      const replied = opp.status === "Replied" || !!inbound;
      // Number sent messages oldest-first as 1..N for "الرسالة N من M".
      const sentOrdered = [...buckets.sent]
        .sort((a, b) => new Date(a.sentAt || a.createdAt).getTime() - new Date(b.sentAt || b.createdAt).getTime())
        .map((e, i) => ({ id: e.id, seq: i + 1 }));
      journey = {
        opportunityStatus: opp.status,
        journeyStatus: opp.journeyStatus,
        replied,
        repliedAt: inbound?.createdAt ?? null,
        stoppedReason: opp.outreachStoppedReason ?? null,
        stoppedAt: opp.outreachStoppedAt ?? null,
        total,
        sentOrdered,
      };
    }
  }

  return {
    emails,
    buckets,
    journey,
    counts: {
      total: emails.length,
      sent: buckets.sent.length,
      inFlight: buckets.inFlight.length,
      drafts: buckets.drafts.length,
      scheduled: scheduled.length,
      opened: emails.filter((e) => ["Opened", "Clicked"].includes(e.status)).length,
      clicked: emails.filter((e) => e.status === "Clicked").length,
    },
  };
}

// ── Messages grouped by campaign ─────────────────────────────────────────────

export type CampaignMessageGroup = {
  campaignId: string | null;
  name: string;
  status: string | null;
  total: number;
  sent: number;
  opened: number;
  clicked: number;
  drafts: number;
  lastAt: number | null;
};

/** Outbound messages rolled up per campaign, for the messages overview cards. */
export async function getCampaignMessageGroups(): Promise<CampaignMessageGroup[]> {
  const emails = await prisma.emailMessage.findMany({
    where: { direction: "Outbound" },
    select: { campaignId: true, status: true, createdAt: true, campaign: { select: { name: true, status: true } } },
  });
  const map = new Map<string, CampaignMessageGroup>();
  for (const e of emails) {
    const key = e.campaignId ?? "__none__";
    let g = map.get(key);
    if (!g) {
      g = { campaignId: e.campaignId, name: e.campaign?.name ?? "بدون حملة", status: e.campaign?.status ?? null, total: 0, sent: 0, opened: 0, clicked: 0, drafts: 0, lastAt: null };
      map.set(key, g);
    }
    g.total++;
    if (["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"].includes(e.status)) g.sent++;
    if (["Opened", "Clicked"].includes(e.status)) g.opened++;
    if (e.status === "Clicked") g.clicked++;
    if (e.status === "Draft") g.drafts++;
    const t = new Date(e.createdAt).getTime();
    if (!g.lastAt || t > g.lastAt) g.lastAt = t;
  }
  return [...map.values()].sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
}

// ── Per-step journey analytics ───────────────────────────────────────────────

export type JourneyStepStats = {
  stepId: string;
  name: string;
  trigger: string;
  delayMinutes: number;
  action: "auto_send" | "queue";
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  scheduled: number;
  openRate: number;
  clickRate: number;
};

export type JourneyAnalytics = {
  enabled: boolean;
  steps: JourneyStepStats[];
  totals: { sent: number; opened: number; clicked: number; scheduled: number; openRate: number; clickRate: number };
};

const SENT_STATES = ["Sent", "Delivered", "Opened", "Clicked", "Bounced", "Complained"];
const rate = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

/** Per-step performance of a campaign's journey: sent → delivered → opened → clicked. */
export async function getJourneyAnalytics(campaignId: string): Promise<JourneyAnalytics> {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { journey: true } });
  const journey = parseJourney(campaign?.journey);
  const zero = { sent: 0, opened: 0, clicked: 0, scheduled: 0, openRate: 0, clickRate: 0 };
  if (!journey.enabled || !journey.steps?.length) return { enabled: false, steps: [], totals: zero };

  const [emails, pending] = await Promise.all([
    prisma.emailMessage.findMany({
      where: { campaignId, direction: "Outbound", journeyStepId: { not: null } },
      select: { journeyStepId: true, status: true },
    }),
    prisma.journeyAction.findMany({ where: { status: "pending", campaignId }, select: { stepId: true } }),
  ]);

  const pendingByStep = new Map<string, number>();
  for (const p of pending) pendingByStep.set(p.stepId, (pendingByStep.get(p.stepId) ?? 0) + 1);

  const steps: JourneyStepStats[] = journey.steps.map((s) => {
    const mine = emails.filter((e) => e.journeyStepId === s.id);
    const sent = mine.filter((e) => SENT_STATES.includes(e.status)).length;
    const delivered = mine.filter((e) => ["Delivered", "Opened", "Clicked"].includes(e.status)).length;
    const opened = mine.filter((e) => ["Opened", "Clicked"].includes(e.status)).length;
    const clicked = mine.filter((e) => e.status === "Clicked").length;
    const bounced = mine.filter((e) => ["Bounced", "Complained"].includes(e.status)).length;
    return {
      stepId: s.id,
      name: s.name || s.subject || JOURNEY_TRIGGER_LABEL[s.trigger.on],
      trigger: JOURNEY_TRIGGER_LABEL[s.trigger.on],
      delayMinutes: s.delayMinutes ?? 0,
      action: s.action === "auto_send" ? "auto_send" : "queue",
      sent,
      delivered,
      opened,
      clicked,
      bounced,
      scheduled: pendingByStep.get(s.id) ?? 0,
      openRate: rate(opened, sent),
      clickRate: rate(clicked, sent),
    };
  });

  const t = steps.reduce(
    (a, s) => ({ sent: a.sent + s.sent, opened: a.opened + s.opened, clicked: a.clicked + s.clicked, scheduled: a.scheduled + s.scheduled }),
    { sent: 0, opened: 0, clicked: 0, scheduled: 0 },
  );
  return {
    enabled: true,
    steps,
    totals: { ...t, openRate: rate(t.opened, t.sent), clickRate: rate(t.clicked, t.sent) },
  };
}
