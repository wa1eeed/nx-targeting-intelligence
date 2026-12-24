import { LineChart, Filter, BarChart3, Coins } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { UrlTabs, resolveTab } from "@/components/ui/url-tabs";
import { prisma } from "@/lib/prisma";
import { AnalyticsSection } from "./analytics-section";
import { FunnelSection } from "./funnel-section";
import { RevenueSection } from "./revenue-section";

export const dynamic = "force-dynamic";
export const metadata = { title: "التحليلات والقمع" };

const TABS = ["performance", "funnel", "revenue"] as const;

export default async function InsightsPage({ searchParams }: { searchParams: { tab?: string } }) {
  // URL tabs (Wave 3): /insights?tab=revenue lands on revenue, not performance.
  const tab = resolveTab(searchParams.tab, [...TABS], "performance");
  const [campaigns, opportunities, won] = await Promise.all([
    prisma.campaign.count({ where: { status: { not: "Archived" } } }),
    prisma.opportunity.count(),
    prisma.opportunity.count({ where: { status: "Won" } }),
  ]);
  return (
    <div className="animate-in">
      <PageHeader
        icon={<LineChart className="size-5" />}
        title="التحليلات والقمع"
        description="أداء النشاط والحملات، ورحلة التحويل من الاكتشاف إلى الصفقة — كل الأرقام من البيانات الفعلية."
      />
      <UrlTabs
        basePath="/insights"
        active={tab}
        tabs={[
          { key: "performance", label: "الأداء", icon: <BarChart3 className="size-4" />, count: campaigns },
          { key: "funnel", label: "القمع", icon: <Filter className="size-4" />, count: opportunities },
          { key: "revenue", label: "الإيراد والعائد", icon: <Coins className="size-4" />, count: won },
        ]}
      />
      {tab === "performance" ? <AnalyticsSection /> : tab === "funnel" ? <FunnelSection /> : <RevenueSection />}
    </div>
  );
}
