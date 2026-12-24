import { CalendarClock, RotateCcw, Layers } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { UrlTabs, resolveTab } from "@/components/ui/url-tabs";
import { LiveStatusPanel } from "@/components/outreach/live-status-panel";
import { UnifiedQueue } from "@/components/outreach/unified-queue";
import { countUnifiedQueue } from "@/lib/services/unified-queue";
import { prisma } from "@/lib/prisma";
import { RetargetSection, countRetargetAttention } from "./retarget-section";
import { ScheduleSection } from "./schedule-section";

export const dynamic = "force-dynamic";
export const metadata = { title: "المتابعات" };

const TABS = ["queue", "retarget", "schedule"] as const;

export default async function FollowupsPage({ searchParams }: { searchParams: { tab?: string } }) {
  // URL tabs (Wave 3): ?tab=queue|retarget|schedule — deep links land right,
  // only the active panel renders. Legacy ?tab=automation maps to the queue.
  const tab = resolveTab(searchParams.tab === "automation" ? "queue" : searchParams.tab, [...TABS], "queue");
  const [queueCount, retargetCount, scheduleDue] = await Promise.all([
    countUnifiedQueue(),
    countRetargetAttention().catch(() => 0),
    prisma.opportunity.count({
      where: { followupAt: { not: null, lte: new Date() }, status: { notIn: ["Won", "Lost"] } },
    }),
  ]);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<CalendarClock className="size-5" />}
        title="المتابعات والجدولة"
        description="الطابور الموحد هو بيت كل المجدول: خطوات ومعتمدة وإعادة محاولات بترتيب التنفيذ، وإعادة الاستهداف والجدول الزمني جنبه."
      />
      <LiveStatusPanel />
      <UrlTabs
        basePath="/followups"
        active={tab}
        tabs={[
          { key: "queue", label: "الطابور الموحد", icon: <Layers className="size-4" />, count: queueCount },
          { key: "retarget", label: "إعادة الاستهداف", icon: <RotateCcw className="size-4" />, count: retargetCount },
          { key: "schedule", label: "الجدول الزمني", icon: <CalendarClock className="size-4" />, count: scheduleDue },
        ]}
      />
      {tab === "queue" ? <UnifiedQueue /> : tab === "retarget" ? <RetargetSection /> : <ScheduleSection />}
    </div>
  );
}
