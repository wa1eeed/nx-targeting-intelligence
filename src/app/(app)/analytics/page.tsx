import Link from "next/link";
import { BarChart3, Megaphone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { TrendChart } from "@/components/trend-chart";
import { CampaignStatusBadge } from "@/lib/labels";
import { getActivitySeries, getCampaignsPerformance } from "@/lib/services/stats";

export const dynamic = "force-dynamic";

const k = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : `${Math.round(n)}`);

export default async function AnalyticsPage() {
  const [series, campaigns] = await Promise.all([getActivitySeries(30), getCampaignsPerformance()]);

  const totals = series.reduce(
    (a, d) => ({ companies: a.companies + d.companies, opportunities: a.opportunities + d.opportunities, sent: a.sent + d.sent, replies: a.replies + d.replies }),
    { companies: 0, opportunities: 0, sent: 0, replies: 0 },
  );

  return (
    <div>
      <PageHeader
        icon={<BarChart3 className="size-5" />}
        title="التحليلات"
        description="اتجاه النشاط خلال 30 يوماً ومقارنة أداء الحملات — لتعرف ما ينجح وأين تضاعف الجهد."
      />

      <Card className="mb-5">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><BarChart3 className="size-4 text-primary" />النشاط · آخر 30 يوماً</CardTitle>
          <div className="hidden sm:flex items-center gap-4 text-[11px] text-muted-foreground tabular-nums">
            <span>شركات {totals.companies}</span>
            <span>فرص {totals.opportunities}</span>
            <span>مُرسلة {totals.sent}</span>
            <span>ردود {totals.replies}</span>
          </div>
        </CardHeader>
        <CardContent>
          <TrendChart
            series={[
              { label: "شركات", color: "#6366f1", values: series.map((d) => d.companies) },
              { label: "فرص", color: "#0ea5e9", values: series.map((d) => d.opportunities) },
              { label: "مُرسلة", color: "#f59e0b", values: series.map((d) => d.sent) },
              { label: "ردود", color: "#10b981", values: series.map((d) => d.replies) },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Megaphone className="size-4 text-primary" />أداء الحملات</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {campaigns.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] text-muted-foreground bg-muted/40">
                    <th className="text-right font-medium px-4 py-2.5">الحملة</th>
                    <th className="text-center font-medium px-3 py-2.5">شركات</th>
                    <th className="text-center font-medium px-3 py-2.5">فرص</th>
                    <th className="text-center font-medium px-3 py-2.5">مؤهّلة</th>
                    <th className="text-center font-medium px-3 py-2.5">تواصل</th>
                    <th className="text-center font-medium px-3 py-2.5">ردّ</th>
                    <th className="text-center font-medium px-3 py-2.5">مكسوبة</th>
                    <th className="text-center font-medium px-3 py-2.5">نسبة الرد</th>
                    <th className="text-left font-medium px-4 py-2.5">pipeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {campaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-accent/40 transition-colors">
                      <td className="px-4 py-2.5">
                        <Link href={`/campaigns/${c.id}`} className="hover:text-primary font-medium inline-flex items-center gap-2">
                          <span className="truncate max-w-[220px]">{c.name}</span>
                          <CampaignStatusBadge status={c.status} />
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.companies}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.opportunities}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.qualified}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.contacted}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.replied}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.won}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{c.replyRate}٪</td>
                      <td className="px-4 py-2.5 text-left tabular-nums text-muted-foreground">{k(c.pipeline)} ر.س</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6"><EmptyState icon={<Megaphone className="size-6" />} title="لا حملات بعد" description="أنشئ حملة لتبدأ مقارنة الأداء." /></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
