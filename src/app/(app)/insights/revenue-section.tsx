import Link from "next/link";
import { Coins, TrendingUp, Trophy, Percent, CalendarCheck, Repeat, Megaphone, ArrowLeft, LineChart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/page-header";
import { getRevenue, getRevenueByMonth } from "@/lib/services/stats";
import { formatDate } from "@/lib/utils";
import { ExportButton } from "@/components/export-button";
import { MetricDictionary } from "@/components/metric-dictionary";

const sar = (halalas: number) => `${Math.round(halalas / 100).toLocaleString("en")} ر.س`;
const contractLabel = (c: string | null) =>
  c === "monthly" ? "شهري" : c === "yearly" ? "سنوي" : c === "one_time" ? "مرة واحدة" : "—";

export async function RevenueSection() {
  const [r, trend] = await Promise.all([getRevenue(), getRevenueByMonth(6)]);

  if (r.wonCount === 0) {
    return (
      <EmptyState
        icon={<Coins className="size-6" />}
        title="ما سجلت أي صفقة للحين"
        description="سجّل صفقة رابحة من صفحة الفرصة بزر «تسجيل صفقة»، وتظهر هنا قيمة الفلوس والصفقات."
      />
    );
  }

  const maxCamp = Math.max(1, ...r.byCampaign.map((c) => c.value));

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard className="rounded-[22px] shadow-sm" href="/opportunities?status=Won" label="قيمة العقود بالسنة (مو فلوس انقبضت)" value={sar(r.annualRevenue)} icon={<Coins className="size-4" />} tone="primary" hint="شهري×12 + سنوي + مرة واحدة" />
        <StatCard className="rounded-[22px] shadow-sm" label="الدخل الشهري الثابت" value={sar(r.mrr)} icon={<Repeat className="size-4" />} tone="success" hint="اشتراكات شهرية شغالة" />
        <StatCard className="rounded-[22px] shadow-sm" label="متوسط قيمة الصفقة" value={sar(r.avgDeal)} icon={<TrendingUp className="size-4" />} />
        <StatCard className="rounded-[22px] shadow-sm" href="/opportunities?stage=decided" label="نسبة الفوز من اللي انتهت" value={`${r.winRate}%`} icon={<Percent className="size-4" />} hint={`${r.wonCount} رابحة · ${r.lostCount} خاسرة`} />
      </div>

      <div className="mb-6 flex justify-start"><ExportButton kind="deals" label="نزل الصفقات ملف CSV" /></div>

      {/* Monthly revenue trend (last 6 months) */}
      <Card className="mb-6 rounded-[22px] shadow-sm">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><LineChart className="size-4 text-primary" />الصفقات كل شهر</CardTitle>
          <span className="text-[13px] text-muted-foreground">آخر 6 أشهر · قيمة سنوية للصفقات المُغلقة</span>
        </CardHeader>
        <CardContent className="pt-5 sm:pt-6">
          <div className="flex items-end justify-between gap-2 sm:gap-4" style={{ height: "170px" }}>
            {trend.buckets.map((b) => {
              const pct = Math.round((b.value / trend.max) * 100);
              return (
                <div key={b.key} className="flex flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[13px] font-bold tabular-nums text-muted-foreground">{b.value > 0 ? sar(b.value) : ""}</span>
                  <div className="flex w-full max-w-[52px] flex-col justify-end overflow-hidden rounded-t-[10px] bg-muted" style={{ height: "120px" }}>
                    <div className="w-full rounded-t-[10px] bg-gradient-to-b from-[#0aa6a6] to-[#046077] transition-all" style={{ height: `${Math.max(b.value > 0 ? 6 : 0, pct)}%` }} />
                  </div>
                  <span className="text-[13px] font-medium text-muted-foreground">{b.label}</span>
                  {b.count > 0 ? <span className="text-[13px] text-muted-foreground">{b.count} صفقة</span> : <span className="text-[13px] text-transparent">0</span>}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue composition + this month */}
        <Card className="rounded-[22px] shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Coins className="size-4 text-primary" />من وين تجي الفلوس</CardTitle>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <div className="text-[13px] text-muted-foreground">صفقات مرة وحدة</div>
                <div className="money text-lg font-extrabold">{sar(r.oneTime)}</div>
              </div>
              <div>
                <div className="text-[13px] text-muted-foreground">عقود سنوية</div>
                <div className="money text-lg font-extrabold">{sar(r.yearly)}</div>
              </div>
              <div>
                <div className="text-[13px] text-muted-foreground">دخل ثابت بالسنة</div>
                <div className="money text-lg font-extrabold text-emerald-700 dark:text-emerald-300">{sar(r.arr)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-[16px] bg-gradient-to-l from-[#046077]/[0.08] to-transparent px-4 py-3 text-sm">
              <CalendarCheck className="size-4 shrink-0 text-primary" />
              <span>
                هذا الشهر: <b className="tabular-nums">{r.thisMonthCount}</b> صفقة بقيمة سنوية <b className="money">{sar(r.thisMonthValue)}</b>
              </span>
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground text-pretty">
              القيمة السنوية توحّد المقارنة: الاشتراك الشهري يُضرب ×12، والعقد السنوي كما هو، وصفقة المرة الواحدة كما هي.
            </p>
          </CardContent>
        </Card>

        {/* Revenue by campaign (attribution) */}
        <Card className="rounded-[22px] shadow-sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2"><Megaphone className="size-4 text-primary" />الصفقات حسب الحملة</CardTitle>
            <Link href="/campaigns" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-primary transition-colors">
              الحملات <ArrowLeft className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <div className="space-y-3">
              {r.byCampaign.map((c, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 truncate text-[13px] font-medium" title={c.name}>{c.name}</span>
                  <div className="relative h-6 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-gradient-to-l from-[#0aa6a6] to-[#046077]" style={{ width: `${Math.max(6, Math.round((c.value / maxCamp) * 100))}%` }} />
                    <span className="absolute inset-y-0 right-2 flex items-center text-[13px] font-bold tabular-nums text-foreground/80">{sar(c.value)}</span>
                  </div>
                  <span className="w-14 shrink-0 text-[13px] text-muted-foreground tabular-nums text-left">{c.count} صفقة</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent wins */}
      <Card className="mt-6 rounded-[22px] shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Trophy className="size-4 text-emerald-500" />آخر الصفقات</CardTitle>
        </CardHeader>
        <CardContent className="pt-5 sm:pt-6">
          <ul className="divide-y divide-border/60">
            {r.recentWins.map((w, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-b from-emerald-500/[0.14] to-transparent text-emerald-700 dark:text-emerald-300"><Trophy className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{w.company}</div>
                  <div className="truncate text-[13px] text-muted-foreground">{w.need} · {contractLabel(w.contract)}</div>
                </div>
                <div className="shrink-0 text-left">
                  <div className="money text-sm font-extrabold">{sar(w.value)}</div>
                  {w.at ? <div className="text-[13px] text-muted-foreground">أُغلقت {formatDate(w.at)}</div> : null}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <div className="mt-6">
        <MetricDictionary keys={["annualRevenue", "arr", "winDecided", "winAll"]} />
      </div>
    </div>
  );
}
