/** Outreach timing for an opportunity, derived from its emails:
 *  when it was last contacted, whether we're still awaiting a reply, and how
 *  many days have passed. Used to order and flag "awaiting reply" opportunities. */

type Em = { status: string; direction?: string | null; raw?: any; sentAt?: Date | string | null; createdAt?: Date | string | null };

import { SENT_LANE_STATUSES } from "./services/campaign-gates";
import { isHumanReplyEmail } from "./reply-classify";
const SENT: readonly string[] = SENT_LANE_STATUSES;

export function outreachTiming(emails?: Em[] | null) {
  const list = emails ?? [];
  const sentTimes = list
    .filter((e) => (e.direction ?? "Outbound") === "Outbound" && SENT.includes(e.status))
    .map((e) => new Date((e.sentAt ?? e.createdAt) as any).getTime())
    .filter((t) => Number.isFinite(t));
  const lastSentAt = sentTimes.length ? new Date(Math.max(...sentTimes)) : null;
  const hasReply = list.some((e) => isHumanReplyEmail(e));
  const awaitingReply = !!lastSentAt && !hasReply;
  const daysSince = lastSentAt ? Math.floor((Date.now() - lastSentAt.getTime()) / 86400000) : null;
  return { lastSentAt, hasReply, awaitingReply, daysSince };
}

export type FollowupRec = { tone: "due" | "warn" | "cold"; label: string } | null;

/** What to do next for an opportunity: a scheduled follow-up that's due, or a
 *  suggested follow-up / re-target based on how long we've awaited a reply. */
export function followupRecommendation(opts: {
  status: string;
  followupAt?: Date | string | null;
  daysSince: number | null;
  awaitingReply: boolean;
}): FollowupRec {
  // A customer who replied is never retarget attention (owner 2027-01-01):
  // follow-up auto-stopped, next contact is the owner's manual decision.
  if (["Won", "Lost", "Replied"].includes(opts.status)) return null;
  const due = opts.followupAt ? new Date(opts.followupAt).getTime() <= Date.now() : false;
  if (due) return { tone: "due", label: "جاء وقت متابعتها" };
  if (opts.awaitingReply && opts.daysSince != null) {
    if (opts.daysSince >= 30) return { tone: "cold", label: "بارد — أعد الاستهداف أو أرشِف" };
    if (opts.daysSince >= 14) return { tone: "warn", label: "متابعة ثانية مقترحة" };
    if (opts.daysSince >= 3) return { tone: "warn", label: "حان وقت المتابعة" };
  }
  return null;
}
