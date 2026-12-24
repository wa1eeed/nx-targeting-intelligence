import Link from "next/link";
import { Coins, TrendingUp, Trophy, Percent, CalendarCheck, Repeat, Megaphone, ArrowLeft, LineChart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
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
      <Card>
        <CardContent className="py-14 text-center">
          <Coins className="mx-auto mb-3 size-8 text-muted-foreground/50" />
          <p className="text-sm font-medium">لا توجد صفقات مسجّلة بعد</p>
          <p className="mt-1 text-xs text-muted-foreground">
            سجّل صفقة رابحة من صفحة الفرصة (زر «تسجيل صفقة») لتظهر هنا قيمة الإيراد والعائد.
          </p>
        </CardContent>
      </Card>
    );
  }

  const maxCamp = Math.max(1, ...r.byCampaign.map((c) => c.value));

  return (
    <div>
      <div className="mb-4 flex justify-start">
        <ExportButton kind="deals" label="تصدير الصفقات CSV" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard href="/opportunities?status=Won" label="الإيراد السنوي (قيمة عقود، ليست محصّلاً)" value={sar(r.annualRevenue)} icon={<Coins className="size-4" />} tone="primary" hint="شهري×12 + سنوي + مرة واحدة" />
        <StatCard label="الإيراد الشهري المتكرّر (MRR)" value={sar(r.mrr)} icon={<Repeat className="size-4" />} tone="success" hint={`سنوياً ≈ ${sar(r.arr)}`} />
        <StatCard label="متوسط حجم الصفقة" value={sar(r.avgDeal)} icon={<TrendingUp className="size-4" />} />
        <StatCard href="/opportunities?stage=decided" label="الفوز من المحسومة" value={`${r.winRate}٪`} icon={<Percent className="size-4" />} hint={`${r.wonCount} مكسوبة · ${r.lostCount} خاسرة`} />
      </div>

      {/* Monthly revenue trend (last 6 months) */}
      <Card className="mb-6">
        <CardHeader className="flex-row items-center justify-between border-b border-border/60">
          <CardTitle className="flex items-center gap-2"><LineChart className="size-4 text-primary" />اتجاه الإيراد الشهري</CardTitle>
          <span className="text-[11px] text-muted-foreground">آخر 6 أشهر · قيمة سنوية للصفقات المُغلقة</span>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex items-end justify-between gap-2 sm:gap-4" style={{ height: "170px" }}>
            {trend.buckets.map((b) => {
              const pct = Math.round((b.value / trend.max) * 100);
              return (
                <div key={b.key} className="flex flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[10px] font-bold tabular-nums text-muted-foreground">{b.value > 0 ? Math.round(b.value / 100000).toLocaleString("en") + "k" : ""}</span>
                  <div className="flex w-full max-w-[52px] flex-col justify-end overflow-hidden rounded-t-lg bg-muted/40" style={{ height: "120px" }}>
                    <div className="w-full rounded-t-lg bg-gradient-to-t from-primary to-primary/70 transition-all" style={{ height: `${Math.max(b.value > 0 ? 6 : 0, pct)}%` }} />
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground">{b.label}</span>
                  {b.count > 0 ? <span className="text-[10px] text-muted-foreground">{b.count} صفقة</span> : <span className="text-[10px] text-transparent">0</span>}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue composition + this month */}
        <Card>
          <CardHeader className="border-b border-border/60">
            <CardTitle className="flex items-center gap-2"><Coins className="size-4 text-primary" />تركيب الإيراد</CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <div className="text-[11px] text-muted-foreground">إيراد لمرة واحدة</div>
                <div className="text-lg font-extrabold tabular-nums">{sar(r.oneTime)}</div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">عقود سنوية</div>
                <div className="text-lg font-extrabold tabular-nums">{sar(r.yearly)}</div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">متكرّر سنوي (ARR)</div>
                <div className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{sar(r.arr)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/[0.05] px-4 py-3 text-sm">
              <CalendarCheck className="size-4 shrink-0 text-primary" />
              <span>
                هذا الشهر: <b className="tabular-nums">{r.thisMonthCount}</b> صفقة بقيمة سنوية <b className="tabular-nums">{sar(r.thisMonthValue)}</b>
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground text-pretty">
              القيمة السنوية توحّد المقارنة: الاشتراك الشهري يُضرب ×12، والعقد السنوي كما هو، وصفقة المرة الواحدة كما هي.
            </p>
          </CardContent>
        </Card>

        {/* Revenue by campaign (attribution) */}
        <Card>
          <CardHeader className="flex-row items-center justify-between border-b border-border/60">
            <CardTitle className="flex items-center gap-2"><Megaphone className="size-4 text-primary" />الإيراد حسب الحملة</CardTitle>
            <Link href="/campaigns" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
              الحملات <ArrowLeft className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="space-y-3">
              {r.byCampaign.map((c, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 truncate text-xs font-medium" title={c.name}>{c.name}</span>
                  <div className="relative h-6 flex-1 overflow-hidden rounded-lg bg-muted">
                    <div className="h-full rounded-lg bg-primary/55" style={{ width: `${Math.max(6, Math.round((c.value / maxCamp) * 100))}%` }} />
                    <span className="absolute inset-y-0 right-2 flex items-center text-[11px] font-bold tabular-nums text-foreground/80">{sar(c.value)}</span>
                  </div>
                  <span className="w-14 shrink-0 text-[11px] text-muted-foreground tabular-nums text-left">{c.count} صفقة</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent wins */}
      <Card className="mt-6">
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2"><Trophy className="size-4 text-emerald-500" />آخر الصفقات المكسوبة</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <ul className="divide-y divide-border/60">
            {r.recentWins.map((w, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"><Trophy className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{w.company}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{w.need} · {contractLabel(w.contract)}</div>
                </div>
                <div className="shrink-0 text-left">
                  <div className="text-sm font-extrabold tabular-nums">{sar(w.value)}</div>
                  {w.at ? <div className="text-[10px] text-muted-foreground">{formatDate(w.at)}</div> : null}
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
