import { prisma } from "@/lib/prisma";

/**
 * Last-sent + next-queued message per opportunity, for card previews.
 * Fetched ONLY for the opportunities on the rendered page (pagination
 * first), so bodies never load for a whole 300-row backlog — the retarget
 * section timed out in production doing exactly that (2026-12-25).
 * - last: newest outbound with sentAt (what the client actually received).
 * - next: earliest unsent generated Draft/Approved (what would go next,
 *   including a scheduled-later closing).
 */
export async function getOpportunityMessagePreviews(opportunityIds: string[]) {
  const map = new Map<string, { last: any | null; next: any | null }>();
  const ids = [...new Set(opportunityIds.filter(Boolean))];
  if (!ids.length) return map;
  const [sent, queued] = await Promise.all([
    prisma.emailMessage.findMany({
      where: { opportunityId: { in: ids }, direction: "Outbound", sentAt: { not: null } },
      orderBy: { sentAt: "desc" },
      include: { company: true, campaign: true },
    }).catch(() => [] as any[]),
    prisma.emailMessage.findMany({
      where: {
        opportunityId: { in: ids }, direction: "Outbound",
        status: { in: ["Draft", "Approved"] }, contentGenerated: true,
      },
      orderBy: [{ holdUntil: "asc" }, { createdAt: "asc" }],
      include: { company: true, campaign: true },
    }).catch(() => [] as any[]),
  ]);
  for (const id of ids) map.set(id, { last: null, next: null });
  for (const e of sent as any[]) {
    const slot = e.opportunityId ? map.get(e.opportunityId) : null;
    if (slot && !slot.last) slot.last = e;
  }
  for (const e of queued as any[]) {
    const slot = e.opportunityId ? map.get(e.opportunityId) : null;
    if (slot && !slot.next) slot.next = e;
  }
  return map;
}
