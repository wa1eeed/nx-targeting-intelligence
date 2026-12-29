import { prisma } from "@/lib/prisma";

/** Persistent in-platform notifications (hot company, booking, trigger,
 *  deliverability). Complements the derived attention feed in
 *  notifications.ts: these rows survive until read and dedupe by key. */

export async function createNotification(input: {
  kind: string; title: string; body?: string; href?: string;
  companyId?: string | null; opportunityId?: string | null; dedupeKey?: string;
}): Promise<{ created: boolean; id?: string }> {
  if (input.dedupeKey) {
    const existing = await prisma.notification.findUnique({
      where: { dedupeKey: input.dedupeKey }, select: { id: true },
    }).catch(() => null);
    if (existing) return { created: false, id: existing.id };
  }
  try {
    const row = await prisma.notification.create({
      data: {
        kind: input.kind, title: input.title.slice(0, 300), body: (input.body ?? "").slice(0, 1000),
        href: input.href ?? null, companyId: input.companyId ?? null,
        opportunityId: input.opportunityId ?? null, dedupeKey: input.dedupeKey ?? null,
      },
    });
    return { created: true, id: row.id };
  } catch {
    return { created: false }; // unique race = already notified
  }
}

export async function listNotifications(opts: { unreadOnly?: boolean; kind?: string; take?: number } = {}) {
  const where: any = {};
  if (opts.unreadOnly) where.readAt = null;
  if (opts.kind) where.kind = opts.kind;
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: Math.min(opts.take ?? 50, 100) }),
    prisma.notification.count({ where: { readAt: null } }),
  ]);
  return { items, unreadCount };
}

export async function markNotificationRead(id: string) {
  const res = await prisma.notification.updateMany({ where: { id, readAt: null }, data: { readAt: new Date() } });
  return { ok: res.count > 0 };
}

export async function markAllNotificationsRead() {
  const res = await prisma.notification.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
  return { ok: true, marked: res.count };
}
