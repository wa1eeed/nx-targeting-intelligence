import { CalendarClock, RotateCcw, Layers } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { UrlTabs, resolveTab } from "@/components/ui/url-tabs";
import { LiveStatusPanel } from "@/components/outreach/live-status-panel";
import { OutreachTabs } from "@/components/outreach/outreach-tabs";
import { UnifiedQueue } from "@/components/outreach/unified-queue";
import { countUnifiedQueue } from "@/lib/services/unified-queue";
import { prisma } from "@/lib/prisma";
import { ACTIVE_STATUSES } from "@/lib/metrics";
import { RetargetSection, countRetargetAttention } from "./retarget-section";
import { ScheduleSection } from "./schedule-section";
import { HotBoard } from "@/components/outreach/hot-board";
import { ChannelTasksPanel } from "@/components/outreach/channel-tasks-panel";

export const dynamic = "force-dynamic";
export const metadata = { title: "المتابعات" };

const TABS = ["queue", "retarget", "schedule"] as const;

export default async function FollowupsPage({ searchParams }: { searchParams: { tab?: string; [key: string]: string | undefined } }) {
  // URL tabs (Wave 3): ?tab=queue|retarget|schedule — deep links land right,
  // only the active panel renders. Legacy ?tab=automation maps to the queue.
  const tab = resolveTab(searchParams.tab === "automation" ? "queue" : searchParams.tab, [...TABS], "queue");
  // Counts, live panel and the active tab load CONCURRENTLY (2026-12-25:
  // sequential awaits stacked three heavy query sets and the page timed
  // out into the route error boundary despite section isolation).
  const [queueCount, retargetCount, scheduleDue, livePanel, hotPanel, tasksPanel, tabSection] = await Promise.all([
    countUnifiedQueue().catch(() => 0),
    countRetargetAttention().catch(() => 0),
    prisma.opportunity.count({
      where: {
        followupAt: { not: null, lte: new Date() }, status: { in: [...ACTIVE_STATUSES] as any },
        OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
      } as any,
    }).catch(() => 0),
    safeSection("حالة الجدولة", () => LiveStatusPanel({})),
    safeSection("عملاء سخنين", () => HotBoard({ q: searchParams.hotQ ?? "", level: searchParams.hotLevel ?? "", min: searchParams.hotMin ?? "" })),
    safeSection("مهام القنوات", () => ChannelTasksPanel({
      channel: searchParams.taskChannel ?? "", status: searchParams.taskStatus ?? "open",
      baseParams: { tab: searchParams.tab, hotQ: searchParams.hotQ, hotLevel: searchParams.hotLevel, hotMin: searchParams.hotMin },
    })),
    tab === "queue"
      ? safeSection("كل اللي بيطلع", () => UnifiedQueue({ searchParams }))
      : tab === "retarget"
        ? safeSection("إعادة الاستهداف", () => RetargetSection({ searchParams }))
        : safeSection("المواعيد", () => ScheduleSection({ searchParams })),
  ]);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<CalendarClock className="size-5" />}
        title="المتابعة والمواعيد"
        description="وش بيطلع، ووش حان وقته، ووش يحتاج قرارك."
      />
      <OutreachTabs active="followups" />
      {livePanel}
      {hotPanel}
      {tasksPanel}
      <UrlTabs
        basePath="/followups"
        active={tab}
        tabs={[
          { key: "queue", label: "كل اللي بيطلع", icon: <Layers className="size-4" />, count: queueCount },
          { key: "retarget", label: "إعادة الاستهداف", icon: <RotateCcw className="size-4" />, count: retargetCount },
          { key: "schedule", label: "المواعيد", icon: <CalendarClock className="size-4" />, count: scheduleDue },
        ]}
      />
      {tabSection}
    </div>
  );
}

/** One failing section must never take the whole page down (production
 *  2026-12-24: /followups errored entirely). Await the section here so its
 *  data errors are caught; render an Arabic notice for that section only. */
async function safeSection(label: string, render: () => Promise<React.ReactNode>) {
  try {
    return await render();
  } catch (err) {
    console.error(`[followups] section "${label}" failed`, err);
    return (
      <div role="alert" className="mb-4 rounded-2xl border border-amber-500/40 bg-amber-500/[0.06] px-5 py-4 text-sm">
        تعذّر تحميل «{label}» الحين — باقي الصفحة شغالة. حدّث الصفحة، وإن تكرر راجِع لوحة الصحة في الإعدادات.
      </div>
    );
  }
}
