import { CalendarClock, RotateCcw, Send } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TabsLite } from "@/components/ui/tabs-lite";
import { RetargetSection } from "./retarget-section";
import { ScheduleSection } from "./schedule-section";
import { AutomationSection } from "./automation-section";
import { LiveStatusPanel } from "@/components/outreach/live-status-panel";

export const dynamic = "force-dynamic";
export const metadata = { title: "المتابعات" };

export default function FollowupsPage() {
  return (
    <div className="animate-in">
      <PageHeader
        icon={<CalendarClock className="size-5" />}
        title="المتابعات والجدولة"
        description="كل ما يحتاج تحريكاً في مكان واحد: خطوات المسار المستحقّة والفرص الباردة، والمتابعات المجدولة بعدّاداتها."
      />
      <LiveStatusPanel />
      <TabsLite
        tabs={[
          { key: "automation", label: "الإرسال الآلي", icon: <Send className="size-4" />, content: <AutomationSection /> },
          { key: "retarget", label: "إعادة الاستهداف", icon: <RotateCcw className="size-4" />, content: <RetargetSection /> },
          { key: "schedule", label: "الجدول الزمني", icon: <CalendarClock className="size-4" />, content: <ScheduleSection /> },
        ]}
      />
    </div>
  );
}
