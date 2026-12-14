import { LineChart, Filter, BarChart3, Coins } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TabsLite } from "@/components/ui/tabs-lite";
import { AnalyticsSection } from "./analytics-section";
import { FunnelSection } from "./funnel-section";
import { RevenueSection } from "./revenue-section";

export const dynamic = "force-dynamic";
export const metadata = { title: "التحليلات والقمع" };

export default function InsightsPage() {
  return (
    <div className="animate-in">
      <PageHeader
        icon={<LineChart className="size-5" />}
        title="التحليلات والقمع"
        description="أداء النشاط والحملات، ورحلة التحويل من الاكتشاف إلى الصفقة — كل الأرقام من البيانات الفعلية."
      />
      <TabsLite
        tabs={[
          { key: "performance", label: "الأداء", icon: <BarChart3 className="size-4" />, content: <AnalyticsSection /> },
          { key: "funnel", label: "القمع", icon: <Filter className="size-4" />, content: <FunnelSection /> },
          { key: "revenue", label: "الإيراد والعائد", icon: <Coins className="size-4" />, content: <RevenueSection /> },
        ]}
      />
    </div>
  );
}
