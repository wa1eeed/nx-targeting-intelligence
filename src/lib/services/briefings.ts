import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { humanReplyWhere } from "@/lib/reply-classify";
import type { OperationSource } from "@prisma/client";

export async function publishBriefing(input: {
  title: string;
  content: string;
  highlights?: unknown[];
  period?: string;
  campaignId?: string;
  createdBy?: OperationSource;
}) {
  return prisma.briefing.create({
    data: {
      title: input.title,
      content: input.content,
      highlights: (input.highlights ?? []) as any,
      period: input.period,
      campaignId: input.campaignId ?? null,
      createdBy: input.createdBy ?? "mcp",
    },
  });
}

export async function getLatestBriefing(campaignId?: string) {
  return prisma.briefing.findFirst({
    where: campaignId ? { campaignId } : {},
    orderBy: { createdAt: "desc" },
  });
}

export async function listBriefings(take = 20) {
  return prisma.briefing.findMany({ orderBy: { createdAt: "desc" }, take });
}

// ── Rounds breakdown ─────────────────────────────────────────────────────────
// A "round" = the work between two executive briefings (Claude publishes one per
// round, e.g. "إحاطة الجولة 11"). We derive each round's funnel from the time window
// between consecutive briefings — no schema change. Optionally scoped to a campaign.

export type RoundStat = {
  index: number;
  label: string;
  from: Date | null;
  to: Date | null;
  current: boolean;
  opps: number;
  qualified: number;
  sent: number;
  opened: number;
  replied: number;
};
export type RoundsSummary = { roundsCount: number; current: RoundStat; rounds: RoundStat[] };

const QUALIFIED_STATUSES = new Set(["Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won"]);
const OPENED_STATUSES = new Set(["Opened", "Clicked"]);
// Email statuses that count as "actually sent" (matches the campaign funnel's sent cohort).
const SENT_STATUSES = ["Sent", "Delivered", "Opened", "Clicked"];

/** Sorted briefing timestamps — the boundaries between rounds. */
export async function getBriefingBounds(): Promise<Date[]> {
  const b = await prisma.briefing.findMany({ orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  return b.map((x) => x.createdAt);
}

/** The round number a date falls in: round N ends at bounds[N-1]; a date after the last
 *  briefing is the current (open) round (bounds.length + 1). */
export function roundForDate(date: Date | string, bounds: Date[]): number {
  const t = new Date(date).getTime();
  for (let i = 0; i < bounds.length; i++) {
    if (t <= new Date(bounds[i]).getTime()) return i + 1;
  }
  return bounds.length + 1;
}

export async function getRoundsSummary(opts?: { campaignId?: string; take?: number }): Promise<RoundsSummary> {
  const take = opts?.take ?? 6;
  const scope = opts?.campaignId ? { campaignId: opts.campaignId } : {};

  const [briefings, opps, outbound, inbound] = await Promise.all([
    prisma.briefing.findMany({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    prisma.opportunity.findMany({ where: scope, select: { createdAt: true, status: true } }),
    // "Sent" is defined by status (matches the campaign funnel), windowed by sentAt — or
    // createdAt when a sent email has no sentAt — so no actually-sent/opened email is lost.
    prisma.emailMessage.findMany({
      where: { ...scope, direction: "Outbound", status: { in: SENT_STATUSES as any } },
      select: { sentAt: true, createdAt: true, status: true },
    }),
    prisma.emailMessage.findMany({ where: { ...scope, direction: "Inbound", AND: [humanReplyWhere(Prisma.AnyNull)] } as any, select: { receivedAt: true, createdAt: true } }),
  ]);

  const bounds = briefings.map((b) => b.createdAt);

  const statFor = (from: Date | null, to: Date | null, index: number, label: string, current: boolean): RoundStat => {
    const inWin = (d: Date | null | undefined) => d != null && (from == null || d > from) && (to == null || d <= to);
    let o = 0, q = 0, s = 0, op = 0, r = 0;
    for (const x of opps) if (inWin(x.createdAt)) { o++; if (QUALIFIED_STATUSES.has(x.status as string)) q++; }
    for (const e of outbound) if (inWin(e.sentAt ?? e.createdAt)) { s++; if (OPENED_STATUSES.has(e.status as string)) op++; }
    for (const e of inbound) if (inWin(e.receivedAt ?? e.createdAt)) r++;
    return { index, label, from, to, current, opps: o, qualified: q, sent: s, opened: op, replied: r };
  };

  const rounds: RoundStat[] = [];
  for (let i = 0; i < bounds.length; i++) {
    rounds.push(statFor(i === 0 ? null : bounds[i - 1], bounds[i], i + 1, `الجولة ${i + 1}`, false));
  }
  const current = statFor(bounds.length ? bounds[bounds.length - 1] : null, null, bounds.length + 1, "الجولة الحالية", true);

  // Show only rounds that actually had activity for this scope. Briefings are global, so a
  // campaign may have run in a few older rounds while the most recent (global) rounds are
  // empty for it — showing those as all-zeros reads as a bug and hides the real numbers. The
  // round labels keep their true numbers; roundsCount reflects rounds-with-activity.
  const active = rounds.filter((r) => r.opps || r.sent || r.opened || r.replied);
  return { roundsCount: active.length, current, rounds: active.reverse().slice(0, take) };
}
