import { prisma } from "@/lib/prisma";
import { parseJourney, type JourneyStep } from "./journey";

export type ScheduledSend = {
  id: string;
  dueAt: Date;
  subject: string;
  stepName: string;
  triggeredBy: string | null;
  company: string | null;
  opportunityId: string;
};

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

  // Resolve the journey steps map (stepId -> step) from the relevant campaign(s).
  const stepById = new Map<string, JourneyStep>();
  const campaignIds = new Set<string>();
  if (opts.campaignId) campaignIds.add(opts.campaignId);
  for (const e of emails) if (e.campaignId) campaignIds.add(e.campaignId);
  let oppIds: string[] = opts.opportunityId ? [opts.opportunityId] : [];
  let oppCompany = new Map<string, string | null>();
  if (opts.campaignId) {
    const opps = await prisma.opportunity.findMany({
      where: { campaignId: opts.campaignId },
      include: { company: true },
    });
    oppIds = opps.map((o) => o.id);
    for (const o of opps) oppCompany.set(o.id, o.company?.nameAr || o.company?.nameEn || null);
    campaignIds.add(opts.campaignId);
  }
  if (campaignIds.size) {
    const camps = await prisma.campaign.findMany({ where: { id: { in: [...campaignIds] } } });
    for (const c of camps) {
      const j = parseJourney(c.journey);
      for (const s of j.steps ?? []) stepById.set(s.id, s);
    }
  }

  const scheduledRows = oppIds.length
    ? await prisma.journeyAction.findMany({
        where: { status: "pending", opportunityId: { in: oppIds } },
        orderBy: { dueAt: "asc" },
      })
    : [];

  // For opportunity view, get its company name once.
  if (opts.opportunityId && !oppCompany.has(opts.opportunityId)) {
    const opp = await prisma.opportunity.findUnique({
      where: { id: opts.opportunityId },
      include: { company: true },
    });
    oppCompany.set(opts.opportunityId, opp?.company?.nameAr || opp?.company?.nameEn || null);
  }

  const scheduled: ScheduledSend[] = scheduledRows.map((a) => {
    const step = stepById.get(a.stepId);
    return {
      id: a.id,
      dueAt: a.dueAt,
      subject: step?.subject?.trim() || step?.name || "خطوة مسار",
      stepName: step?.name || "",
      triggeredBy: a.triggeredBy,
      company: oppCompany.get(a.opportunityId) ?? null,
      opportunityId: a.opportunityId,
    };
  });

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
