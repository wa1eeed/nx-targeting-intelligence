/** Outreach timing for an opportunity, derived from its emails:
 *  when it was last contacted, whether we're still awaiting a reply, and how
 *  many days have passed. Used to order and flag "awaiting reply" opportunities. */

type Em = { status: string; direction?: string | null; sentAt?: Date | string | null; createdAt?: Date | string | null };

const SENT = ["Queued", "Sent", "Delivered", "Opened", "Clicked"];

export function outreachTiming(emails?: Em[] | null) {
  const list = emails ?? [];
  const sentTimes = list
    .filter((e) => (e.direction ?? "Outbound") === "Outbound" && SENT.includes(e.status))
    .map((e) => new Date((e.sentAt ?? e.createdAt) as any).getTime())
    .filter((t) => Number.isFinite(t));
  const lastSentAt = sentTimes.length ? new Date(Math.max(...sentTimes)) : null;
  const hasReply = list.some((e) => e.direction === "Inbound");
  const awaitingReply = !!lastSentAt && !hasReply;
  const daysSince = lastSentAt ? Math.floor((Date.now() - lastSentAt.getTime()) / 86400000) : null;
  return { lastSentAt, hasReply, awaitingReply, daysSince };
}
