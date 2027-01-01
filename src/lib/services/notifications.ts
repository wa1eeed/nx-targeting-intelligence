import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { humanReplyWhere } from "@/lib/reply-classify";
import { NOT_TEST_EMAIL, NOT_TEST_OPPORTUNITY } from "./test-data";
import type { OpportunityStatus } from "@prisma/client";
import { getSendingHealth } from "./emails";
import { getSchedulingConfig } from "./settings";
import { timeAgo } from "@/lib/utils";

const ACTIVE_STATUSES: OpportunityStatus[] = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"];

export type NotifItem = { title: string; subtitle?: string; href: string; ago?: string };
export type NotifGroup = {
  key: string;
  label: string;
  icon: "inbox" | "draft" | "clock" | "send" | "alert";
  tone: "emerald" | "primary" | "amber" | "sky" | "destructive";
  href: string;
  count: number;
  items: NotifItem[];
};

/** Aggregates everything that needs the operator's attention into one actionable feed:
 *  new customer replies, drafts awaiting approval, follow-ups due now, imminent automated
 *  sends, and sending-health alerts. Each item deep-links to where it's handled. The badge
 *  reflects real pending work and shrinks as you act on it — no "mark read" needed. */
export async function getNotifications(): Promise<{ groups: NotifGroup[]; total: number }> {
  const now = new Date();
  const soon = new Date(now.getTime() + 2 * 3600 * 1000);
  const recentSince = new Date(now.getTime() - 3 * 86400000);

  // Frozen work needs no attention: drafts/steps of paused/stopped
  // campaigns never count as awaiting approval or imminent sends.
  const executableCampaign = {
    OR: [
      { campaignId: null },
      { campaign: { is: { status: "Active", sendingPaused: false } } },
    ],
  };
  const activeCampaignIds = new Set(
    (await prisma.campaign.findMany({
      where: { status: "Active", sendingPaused: false }, select: { id: true },
    }).catch(() => [])).map((c: any) => c.id),
  );
  const [replyRows, replyCount, draftRows, draftCount, followupRows, followupCount, scheduledSoonRows, health, leadRows, leadCount] = await Promise.all([
    prisma.emailMessage.findMany({
      where: { direction: "Inbound", receivedAt: { gte: recentSince }, AND: [NOT_TEST_EMAIL, humanReplyWhere(Prisma.AnyNull)] } as any,
      orderBy: { receivedAt: "desc" },
      take: 4,
      include: { company: true, opportunity: { select: { id: true } } },
    }),
    prisma.emailMessage.count({ where: { direction: "Inbound", receivedAt: { gte: recentSince }, AND: [NOT_TEST_EMAIL, humanReplyWhere(Prisma.AnyNull)] } as any }),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: "Draft", sendHoldReason: null, AND: [executableCampaign, NOT_TEST_EMAIL] } as any,
      orderBy: { createdAt: "desc" },
      take: 4,
      include: { company: true },
    }),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Draft", sendHoldReason: null, AND: [executableCampaign] } as any }),
    prisma.opportunity.findMany({
      where: { ...NOT_TEST_OPPORTUNITY, status: { in: ACTIVE_STATUSES }, followupAt: { not: null, lte: now },
        OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }] } as any,
      orderBy: { followupAt: "asc" },
      take: 4,
      include: { company: true },
    }),
    prisma.opportunity.count({ where: { ...NOT_TEST_OPPORTUNITY, status: { in: ACTIVE_STATUSES }, followupAt: { not: null, lte: now },
        OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }] } as any }),
    prisma.journeyAction.findMany({
      where: { status: "pending", dueAt: { lte: soon } },
      select: { campaignId: true, opportunityId: true },
    }).catch(() => []),
    getSendingHealth(),
    prisma.landingLead.findMany({ where: { createdAt: { gte: recentSince } }, orderBy: { createdAt: "desc" }, take: 4, include: { landingPage: { select: { id: true, title: true } } } }).catch(() => []),
    prisma.landingLead.count({ where: { createdAt: { gte: recentSince } } }).catch(() => 0),
  ]);

  const orphanOppIds = [...new Set((scheduledSoonRows as any[]).filter((a) => !a.campaignId).map((a) => a.opportunityId))];
  const orphanBlocked = new Set(
    (orphanOppIds.length
      ? await prisma.opportunity.findMany({
          where: { id: { in: orphanOppIds } },
          select: { id: true, campaign: { select: { status: true, sendingPaused: true } } },
        }).catch(() => [])
      : []
    ).filter((o: any) => o.campaign && (o.campaign.sendingPaused || o.campaign.status !== "Active")).map((o: any) => o.id),
  );
  const scheduledSoon = (scheduledSoonRows as any[]).filter(
    (a) => (a.campaignId ? activeCampaignIds.has(a.campaignId) : !orphanBlocked.has(a.opportunityId)),
  ).length;

  const groups: NotifGroup[] = [];

  if (replyCount > 0) {
    groups.push({
      key: "replies",
      label: "ردود العملاء",
      icon: "inbox",
      tone: "emerald",
      href: "/inbox",
      count: replyCount,
      items: replyRows.map((r) => ({
        title: r.subject || "(بلا موضوع)",
        subtitle: r.company?.nameAr || r.company?.nameEn || r.fromEmail || undefined,
        href: r.opportunityId ? `/opportunities/${r.opportunityId}` : "/inbox",
        ago: r.receivedAt ? timeAgo(r.receivedAt) : undefined,
      })),
    });
  }

  if (draftCount > 0) {
    groups.push({
      key: "drafts",
      label: "مسودات بانتظار الاعتماد",
      icon: "draft",
      tone: "primary",
      href: "/messages",
      count: draftCount,
      items: draftRows.map((d) => ({
        title: d.subject || "(بلا موضوع)",
        subtitle: d.company?.nameAr || d.company?.nameEn || d.toEmail,
        href: d.opportunityId ? `/opportunities/${d.opportunityId}` : "/messages",
        ago: timeAgo(d.createdAt),
      })),
    });
  }

  if (followupCount > 0) {
    groups.push({
      key: "followups",
      label: "متابعات مستحقّة",
      icon: "clock",
      tone: "amber",
      href: "/followups",
      count: followupCount,
      items: followupRows.map((o) => ({
        title: o.company?.nameAr || o.company?.nameEn || o.need,
        subtitle: o.need,
        href: `/opportunities/${o.id}`,
        ago: o.followupAt ? timeAgo(o.followupAt) : undefined,
      })),
    });
  }

  if (scheduledSoon > 0) {
    groups.push({
      key: "scheduled",
      label: "إرسال آلي وشيك (خلال ساعتين)",
      icon: "send",
      tone: "sky",
      href: "/followups?tab=queue",
      count: scheduledSoon,
      items: [],
    });
  }

  // Owner alert: the delivery stop rule is stopping automated sending now.
  const sched = await getSchedulingConfig().catch(() => null);
  const { getBounceGuardState } = await import("./email-gate");
  const deliveryStop = sched ? await getBounceGuardState(new Date(), sched).catch(() => null) : null;
  if (deliveryStop?.blocked) {
    groups.push({
      key: "delivery-stop",
      label: "الإرسال التلقائي واقف لارتفاع الرسائل المرتدة أو الشكاوى",
      icon: "alert",
      tone: "destructive",
      href: "/settings#deliverability",
      count: 1,
      items: [
        {
          title: deliveryStop.reasonAr ?? "أوقفنا الإرسال التلقائي مؤقتاً لحماية نطاق الإرسال",
          subtitle: `${deliveryStop.nextStepAr ?? "راجع العناوين المرتدة ومصادرها."} الإعدادات والأرقام في سلامة الإرسال.`,
          href: "/settings#deliverability",
        },
      ],
    });
  }

  if (health.bounceLevel !== "ok" || health.complaintLevel !== "ok") {
    groups.push({
      key: "health",
      label: "تنبيه كيف الإرسال ماشي؟",
      icon: "alert",
      tone: "destructive",
      href: "/messages",
      count: 1,
      items: [
        {
          title: "ارتفاع الارتداد أو الشكاوى",
          subtitle: `ارتداد ${health.bounceRate}% · شكاوى ${health.complaintRate}% — راجِع جودة القوائم والمحتوى`,
          href: "/messages",
        },
      ],
    });
  }

  if (leadCount > 0) {
    groups.unshift({
      key: "landing-leads",
      label: "عملاء من صفحات العرض",
      icon: "inbox",
      tone: "emerald",
      href: "/landing-pages",
      count: leadCount,
      items: leadRows.map((l: any) => ({
        title: l.name,
        subtitle: `من صفحة «${l.landingPage.title}»${l.email ? ` · ${l.email}` : l.phone ? ` · ${l.phone}` : ""}`,
        href: `/landing-pages?leads=${l.landingPage.id}`,
        ago: timeAgo(l.createdAt),
      })),
    });
  }

  // Persistent center notifications (hot company, booking, trigger,
  // deliverability) — unread rows join the same feed and badge.
  const centerRows = await prisma.notification.findMany({
    where: { readAt: null }, orderBy: { createdAt: "desc" }, take: 4,
  }).catch(() => []);
  const centerCount = await prisma.notification.count({ where: { readAt: null } }).catch(() => 0);
  if (centerCount > 0) {
    groups.unshift({
      key: "center",
      label: "تنبيهات المنصة",
      icon: "alert",
      tone: "amber",
      href: "/followups",
      count: centerCount,
      items: centerRows.map((n: any) => ({
        title: n.title, subtitle: n.body || undefined,
        href: n.href || "/followups", ago: timeAgo(n.createdAt),
      })),
    });
  }

  const total = centerCount + leadCount + replyCount + draftCount + followupCount + scheduledSoon + (health.bounceLevel !== "ok" || health.complaintLevel !== "ok" ? 1 : 0) + (deliveryStop?.blocked ? 1 : 0);
  return { groups, total };
}
