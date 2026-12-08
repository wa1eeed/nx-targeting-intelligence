import { prisma } from "@/lib/prisma";
import { parseJourney, type JourneyStep } from "./journey";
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
  opportunityId: string;
  need: string;
  campaign: string | null;
  campaignId: string | null;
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
  company: {
    nameAr?: string | null;
    nameEn?: string | null;
    email?: string | null;
    salesEmail?: string | null;
    procurementEmail?: string | null;
    adminEmail?: string | null;
  } | null;
  campaign: { name?: string | null; defaultMedia?: unknown; defaultAttachments?: unknown; journey?: unknown } | null;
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
    opportunityId: a.opportunityId,
    need: opp?.need || "—",
    campaign: opp?.campaign?.name ?? null,
    campaignId: opp?.campaignId ?? null,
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

  const stepById = new Map<string, JourneyStep>();
  const seenCampaigns = new Set<string>();
  for (const o of opps) {
    if (!o.campaign || seenCampaigns.has(o.campaign.id)) continue;
    seenCampaigns.add(o.campaign.id);
    for (const s of parseJourney(o.campaign.journey).steps ?? []) stepById.set(s.id, s);
  }

  const now = Date.now();
  return rows.map((a) => resolveScheduledSend(a, oppById.get(a.opportunityId), stepById.get(a.stepId), now));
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
    include: { company: true, campaign: true },
  });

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

  return {
    emails,
    buckets,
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
