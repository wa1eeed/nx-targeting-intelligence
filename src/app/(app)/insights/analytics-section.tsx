import Link from "next/link";
import { BarChart3, Megaphone, Building2, Target, Send, MessageSquare } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/page-header";
import { TrendChart } from "@/components/trend-chart";
import { CampaignStatusBadge } from "@/lib/labels";
import { getActivitySeries, getCampaignsPerformance } from "@/lib/services/stats";

const k = (n: number) => Math.round(n).toLocaleString("en"); // exact numbers, never rounded k

export async function AnalyticsSection() {
  const [series, campaigns] = await Promise.all([getActivitySeries(30), getCampaignsPerformance()]);
  const totals = series.reduce(
    (a, d) => ({ companies: a.companies + d.companies, opportunities: a.opportunities + d.opportunities, sent: a.sent + d.sent, replies: a.replies + d.replies }),
    { companies: 0, opportunities: 0, sent: 0, replies: 0 },
  );
  const legend = [
    { label: "عملاء محتملون", value: totals.companies, color: "#1d4470", icon: Building2 },
    { label: "فرص", value: totals.opportunities, color: "#2a7f8f", icon: Target },
    { label: "مُرسلة", value: totals.sent, color: "#b45309", icon: Send },
    { label: "ردود", value: totals.replies, color: "#1e8a5a", icon: MessageSquare },
  ];

  return (
    <div>
      <Card className="mb-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><BarChart3 className="size-4 text-primary" />النشاط · آخر 30 يوماً</CardTitle>
        </CardHeader>
        <CardContent className="pt-5 sm:pt-6">
          <div className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border bg-border sm:grid-cols-4">
            {legend.map((l) => (
              <div key={l.label} className="bg-card px-4 py-3">
                <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  <span className="size-2 rounded-full" style={{ background: l.color }} />{l.label}
                </div>
                <div className="num mt-1 text-2xl font-extrabold">{l.value}</div>
              </div>
            ))}
          </div>
          <TrendChart
            series={[
              { label: "عملاء محتملون", color: "#1d4470", values: series.map((d) => d.companies) },
              { label: "فرص", color: "#2a7f8f", values: series.map((d) => d.opportunities) },
              { label: "مُرسلة", color: "#b45309", values: series.map((d) => d.sent) },
              { label: "ردود", color: "#1e8a5a", values: series.map((d) => d.replies) },
            ]}
          />
        </CardContent>
      </Card>

      <Card >
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Megaphone className="size-4 text-primary" />أرقام كل حملة</CardTitle>
          <p className="text-[13px] text-muted-foreground">نسبة الرد = اللي ردوا من اللي تواصلنا معهم. اضغط الحملة لتفاصيلها.</p>
        </CardHeader>
        <CardContent className="p-0">
          {campaigns.length ? (
            <>
            {/* Mobile: each campaign as a card with its key metrics */}
            <div className="md:hidden divide-y divide-border/60">
              {campaigns.map((c) => (
                <div key={c.id} className="p-4">
                  <Link href={`/campaigns/${c.id}`} className="flex min-h-11 items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-bold">{c.name}</span>
                    <CampaignStatusBadge status={c.status} />
                  </Link>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {[
                      { l: "عملاء محتملون", v: c.companies },
                      { l: "فرص", v: c.opportunities },
                      { l: "وصلوا للتأهيل", v: c.qualified },
                      { l: "تواصلنا معهم", v: c.contacted },
                      { l: "ردّ", v: c.replied },
                      { l: "رابحة", v: c.won, tone: "text-emerald-700 dark:text-emerald-300" },
                    ].map((m) => (
                      <div key={m.l} className="rounded-lg bg-muted/40 py-2">
                        <div className={`text-base font-extrabold tabular-nums ${m.tone ?? ""}`}>{m.v}</div>
                        <div className="text-[13px] text-muted-foreground">{m.l}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="text-muted-foreground">نسبة الرد <span className="num inline-flex items-center rounded-full bg-accent px-2 py-0.5 font-bold text-primary">{c.replyRate}%</span></span>
                    <span className="text-muted-foreground">قيمة الفرص المفتوحة <b className="money text-foreground">{k(c.pipeline)} ر.س</b></span>
                  </div>
                </div>
              ))}
            </div>
            {/* Desktop: full comparison table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[13px] text-muted-foreground bg-muted/40">
                    <th className="text-right font-semibold px-4 py-3">الحملة</th>
                    <th className="text-center font-semibold px-3 py-3">عملاء محتملون</th>
                    <th className="text-center font-semibold px-3 py-3">فرص</th>
                    <th className="text-center font-semibold px-3 py-3">وصلوا للتأهيل</th>
                    <th className="text-center font-semibold px-3 py-3">تواصلنا معهم</th>
                    <th className="text-center font-semibold px-3 py-3">ردوا</th>
                    <th className="text-center font-semibold px-3 py-3">رابحة</th>
                    <th className="text-center font-semibold px-3 py-3">نسبة الرد</th>
                    <th className="text-left font-semibold px-4 py-3">قيمة الفرص المفتوحة بالتقدير</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {campaigns.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-accent/40">
                      <td className="px-4 py-3">
                        <Link href={`/campaigns/${c.id}`} className="inline-flex items-center gap-2 font-semibold hover:text-primary transition-colors">
                          <span className="truncate max-w-[220px]">{c.name}</span>
                          <CampaignStatusBadge status={c.status} />
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{c.companies}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{c.opportunities}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{c.qualified}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{c.contacted}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{c.replied}</td>
                      <td className="px-3 py-3 text-center tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">{c.won}</td>
                      <td className="px-3 py-3 text-center tabular-nums">
                        <span className="num inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-primary font-bold">{c.replyRate}%</span>
                      </td>
                      <td className="px-4 py-3 text-left text-muted-foreground"><span className="money">{k(c.pipeline)} ر.س</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          ) : (
            <div className="p-6"><EmptyState icon={<Megaphone className="size-6" />} title="لا حملات بعد" description="سو حملة أول، وبعدها تظهر أرقامها هنا." /></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
